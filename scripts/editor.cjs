const { cpSync } = require("node:fs");
cpSync("node_modules/monaco-editor/min/vs", "public/vendor/monaco/vs", { recursive: true });
