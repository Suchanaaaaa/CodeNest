import Editor from "@monaco-editor/react";

export default function CodeEditor({
  language,
  code,
  setCode,
  theme = "dark",
  fontSize = 15,
  onRun,
}) {
  // Editor তৈরি হলে Ctrl/Cmd + Enter command বসানো
  const handleMount = (editor, monaco) => {
    editor.addCommand(
      monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter,
      () => {
        if (onRun) onRun();
      }
    );
  };

  return (
    <div className="editor-container">
      <Editor
        height="100%"
        language={language}
        theme={theme === "dark" ? "vs-dark" : "light"}
        value={code}
        onChange={(value) => setCode(value || "")}
        onMount={handleMount}
        options={{
          fontSize,
          minimap: { enabled: false },
          automaticLayout: true,
          lineNumbers: "on",
          scrollBeyondLastLine: false,
          wordWrap: "on",
          tabSize: 4,
          padding: { top: 16 },
          cursorBlinking: "smooth",
          smoothScrolling: true,
          bracketPairColorization: {
            enabled: true,
          },
        }}
      />
    </div>
  );
}