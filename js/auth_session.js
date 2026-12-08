(function (window) {
    "use strict";
    const paths = Object.freeze({ student: "/login", admin: "/admin/login" });
    const versions = { student: 0, admin: 0 };
    const identities = { student: null, admin: null };
    const lockPrefix = "quynza-logout-blocked-";
    function marker(role) { return "[quynza-logout-blocked-" + role + "]"; }
    function isBlocked(role) {
        path(role);
        if ((window.name || "").includes(marker(role))) return true;
        try { return window.localStorage.getItem(lockPrefix + role) !== null; }
        catch (_) { return true; }
    }
    function block(role) {
        path(role);
        ++versions[role];
        return blockShared(role);
    }
    function blockShared(role) {
        blockLocal(role);
        try { const value = Date.now() + "-" + Math.random(); window.localStorage.setItem(lockPrefix + role, value); return window.localStorage.getItem(lockPrefix + role) === value; }
        catch (_) { return false; }
    }
    function ensureSharedBlock(role) {
        blockLocal(role);
        try {
            if (window.localStorage.getItem(lockPrefix + role) !== null) return true;
        } catch (_) { return false; }
        return blockShared(role);
    }
    // Un logout rechazado conserva la restricción de esta ventana sin alterar
    // la señal compartida mientras otro contexto mantiene el bloqueo exclusivo.
    function blockLocal(role) {
        identities[role] = null;
        if (!(window.name || "").includes(marker(role))) window.name = (window.name || "") + marker(role);
    }
    const generationPrefix = "quynza-session-generation-";
    function generation(role) {
        path(role);
        try { return { ok: true, value: window.localStorage.getItem(generationPrefix + role) || "initial" }; }
        catch (_) { return { ok: false, type: "storage" }; }
    }
    function advanceGeneration(role) {
        try {
            const crypto = window.crypto;
            if (!crypto || typeof crypto.randomUUID !== "function") return false;
            const value = crypto.randomUUID();
            if (!value || value === "initial") return false;
            window.localStorage.setItem(generationPrefix + role, value);
            return window.localStorage.getItem(generationPrefix + role) === value;
        } catch (_) { return false; }
    }
    function withSharedSession(role, operation) { path(role); return coordinate(role, "shared", operation); }
    function withExclusiveSession(role, operation) { path(role); return coordinate(role, "exclusive", operation); }
    function coordinate(role, mode, operation) {
        const locks = window.navigator && window.navigator.locks;
        if (!locks || typeof locks.request !== "function") return Promise.resolve({ ok: false, type: "locks-unavailable" });
        let entered = false;
        try {
            return Promise.resolve(locks.request("quynza-session-" + role, { mode, ifAvailable: true },
                lock => { entered = true; return lock ? operation() : { ok: false, type: "busy" }; }))
                .catch(error => { if (entered) throw error; return { ok: false, type: "locks-unavailable" }; });
        } catch (error) {
            if (entered) throw error;
            return Promise.resolve({ ok: false, type: "locks-unavailable" });
        }
    }
    function unblock(role) {
        try {
            window.localStorage.removeItem(lockPrefix + role);
            if (window.localStorage.getItem(lockPrefix + role) !== null) return false;
            window.name = (window.name || "").replace(marker(role), "");
            return true;
        } catch (_) { return false; }
    }
    function path(role) {
        if (!Object.prototype.hasOwnProperty.call(paths, role)) throw new TypeError("Rol inválido");
        return paths[role];
    }
    function validDate(value) {
        if (typeof value !== "string" || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(value) || !Number.isFinite(Date.parse(value))) return false;
        const year = Number(value.slice(0, 4)), month = Number(value.slice(5, 7)), day = Number(value.slice(8, 10));
        const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
        const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
        return month >= 1 && month <= 12 && day >= 1 && day <= days[month - 1];
    }
    function validUser(user) {
        return user && typeof user.id === "string" && !!user.id.trim() && typeof user.username === "string" && !!user.username.trim();
    }
    function classify(result) {
        if (result.type === "http" && result.status === 401) return { ...result, type: "absent" };
        if (result.type === "http" && result.status === 403) return { ...result, type: "denied" };
        return result;
    }
    async function verify(role, version) {
        const result = await window.QuynzaAPI.request(path(role) + "?action=session", { credentials: "include" });
        if (version !== versions[role]) return { ok: false, type: "superseded" };
        if (!result.ok) return classify(result);
        const data = result.data;
        if (data.role !== role || !validUser(data.user) || !validDate(data.expiresAt) || (role === "student" && (!Array.isArray(data.courseIds) || !data.courseIds.every(id => typeof id === "string" && /^[a-z0-9][a-z0-9_-]{0,63}$/.test(id)) || new Set(data.courseIds).size !== data.courseIds.length))) return { ok: false, type: "unexpected", status: result.status };
        if (role === "student" && Date.parse(data.expiresAt) <= Date.now()) return { ok: false, type: "absent", status: result.status };
        return { ok: true, role, user: { id: data.user.id, username: data.user.username }, expiresAt: data.expiresAt, ...(role === "student" ? { courseIds: [...data.courseIds] } : {}) };
    }
    async function getSession(role) {
        path(role);
        return coordinate(role, "shared", async () => {
            const version = ++versions[role]; identities[role] = null;
            const before = generation(role);
            if (!before.ok) return before;
            const result = await verify(role, version);
            const after = generation(role);
            if (!after.ok) return after;
            if (before.value !== after.value) return { ok: false, type: "superseded" };
            if (result.ok) result.generation = before.value;
            if (version !== versions[role]) return { ok: false, type: "superseded" };
            if (result.ok) identities[role] = { ...result, user: { ...result.user }, ...(role === "student" ? { courseIds: [...result.courseIds] } : {}) };
            return result;
        });
    }
    async function login(role, credentials) {
        const endpoint = path(role);
        return coordinate(role, "exclusive", async () => {
            const version = ++versions[role]; identities[role] = null;
            let initialBlock;
            try { initialBlock = window.localStorage.getItem(lockPrefix + role); }
            catch (_) { return { ok: false, type: "storage" }; }
            if (!advanceGeneration(role)) return { ok: false, type: "storage" };
            const result = await window.QuynzaAPI.request(endpoint, {
                method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ username: credentials.username, password: credentials.password })
        });
        if (version !== versions[role]) return { ok: false, type: "superseded" };
        if (!result.ok) {
            if (result.type === "network" || result.type === "timeout" || result.type === "unexpected" || result.status >= 500) blockShared(role);
            return result;
        }
        const data = result.data;
        const valid = validDate(data.expiresAt) && (role === "student"
            ? data.message === "Login correcto" && validUser(data.user)
            : data.success === true && data.admin === true && typeof data.username === "string" && !!data.username.trim());
        if (!valid) { blockShared(role); return { ok: false, type: "unexpected", status: result.status }; }
        const confirmed = await verify(role, version);
        if (version !== versions[role]) return { ok: false, type: "superseded" };
        if (!confirmed.ok) { blockShared(role); return { ...confirmed, confirmationFailed: true }; }
        if (confirmed.user.username !== (role === "student" ? data.user.username : data.username) ||
            (role === "student" && confirmed.user.id !== data.user.id)) { blockShared(role); return { ok: false, type: "unexpected" }; }
        // No retirar una señal compartida establecida durante este login.
        try {
            if (window.localStorage.getItem(lockPrefix + role) !== initialBlock) return { ok: false, type: "superseded" };
        } catch (_) { return { ok: false, type: "storage", confirmationFailed: true }; }
        if (!unblock(role)) return { ok: false, type: "storage", confirmationFailed: true };
        identities[role] = { ...confirmed, user: { ...confirmed.user }, ...(role === "student" ? { courseIds: [...confirmed.courseIds] } : {}) };
        return confirmed;
        });
    }
    async function logout(role) {
        const endpoint = path(role), version = ++versions[role]; blockLocal(role);
        return coordinate(role, "exclusive", async () => {
            if (!ensureSharedBlock(role) || !advanceGeneration(role)) return { ok: false, type: "storage", remoteRevoked: false };
            const result = await window.QuynzaAPI.request(endpoint + "?action=logout", { method: "POST", credentials: "include" });
            if (version !== versions[role]) return { ok: false, type: "superseded" };
            if (result.ok && result.data.local === true && (result.data.remoteRevoked === true || result.data.remoteRevoked === null))
                return { ok: true, remoteRevoked: result.data.remoteRevoked };
            if (!result.ok) return { ...result, remoteRevoked: false };
            return { ok: false, type: "unexpected", status: result.status, remoteRevoked: false };
        });
    }
    function identity(role) {
        path(role);
        const value = identities[role];
        return value ? { role: value.role, user: { ...value.user }, expiresAt: value.expiresAt, ...(role === "student" ? { courseIds: [...value.courseIds] } : {}) } : null;
    }
    function invalidate(role) {
        path(role);
        ++versions[role];
        identities[role] = null;
    }
    window.QuynzaSession = { login, getSession, logout, identity, isBlocked, block, invalidate, generation, withSharedSession, withExclusiveSession };
})(window);
