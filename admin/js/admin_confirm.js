(function (window, document) {
  "use strict";
  let pending = false;
  window.adminConfirm = function (message, title = "Confirmar acción", accept = "Confirmar") {
    if (pending) return Promise.resolve(false);
    const dialog = document.getElementById("admin-confirm"), cancel = document.getElementById("admin-confirm-cancel"), submit = document.getElementById("admin-confirm-submit");
    const origin = document.activeElement;
    document.getElementById("admin-confirm-title").textContent = title;
    document.getElementById("admin-confirm-description").textContent = message;
    submit.textContent = accept;
    return new Promise(resolve => {
      pending = true;
      function finish(value) {
        if (!pending) return;
        pending = false;
        cancel.removeEventListener("click", onCancel); submit.removeEventListener("click", onSubmit); dialog.removeEventListener("cancel", onEscape);
        if (dialog.open) dialog.close();
        if (origin && origin.isConnected && !origin.disabled) origin.focus();
        resolve(value);
      }
      function onCancel() { finish(false); }
      function onSubmit() { finish(true); }
      function onEscape(event) { event.preventDefault(); finish(false); }
      cancel.addEventListener("click", onCancel); submit.addEventListener("click", onSubmit); dialog.addEventListener("cancel", onEscape);
      dialog.showModal(); cancel.focus();
    });
  };
})(window, document);
