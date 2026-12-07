//
// skulpt_runner.js
// ----------------
// Ejecuta código Python dentro de Skulpt
//

// Función para lectura de archivos stdlib de Skulpt
function builtinRead(x) {
    if (!Sk.builtinFiles || !Sk.builtinFiles.files || Sk.builtinFiles.files[x] === undefined) {
        throw "No se encontró archivo: " + x;
    }
    return Sk.builtinFiles["files"][x];
}

// Objeto runner global
const skulptRunner = {
    ejecutar: async function (codigo, outputElement) {
        let output = "";
        outputElement.textContent = "Ejecutando...";

        try {
            if (typeof Sk === "undefined" || typeof Sk.configure !== "function" ||
                typeof Sk.importMainWithBody !== "function" || !Sk.misceval ||
                typeof Sk.misceval.asyncToPromise !== "function" ||
                !Sk.builtinFiles || !Sk.builtinFiles.files) throw new Error("Skulpt no disponible");
            Sk.configure({
                output: text => { output += text + "\n"; },
                read: builtinRead
            });
        } catch (err) {
            outputElement.textContent = "El ejecutor de Python no está disponible.";
            return;
        }

        try {
            await Sk.misceval.asyncToPromise(() =>
                Sk.importMainWithBody("<stdin>", false, codigo, true)
            );

            outputElement.textContent = output || "(Sin salida)";
        } catch (err) {
            outputElement.textContent = "Error:\n" + err.toString();
        }
    }
};
