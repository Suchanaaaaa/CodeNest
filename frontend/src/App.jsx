
import { useEffect, useRef, useState } from "react";
import axios from "axios";
import CodeEditor from "./components/CodeEditor";
import LanguageSelector from "./components/LanguageSelector";
import OutputConsole from "./components/OutputConsole";

const API = "http://localhost:5000";

const templates = {
  c: `#include <stdio.h>

int main() {
    printf("Hello, CodeNest!\\n");
    return 0;
}`,
  cpp: `#include <iostream>
using namespace std;

int main() {
    cout << "Hello, CodeNest!" << endl;
    return 0;
}`,
  java: `public class Main {
    public static void main(String[] args) {
        System.out.println("Hello, CodeNest!");
    }
}`,
};

const statusLabels = {
  running: "Running...",
  success: "✓ Success",
  error: "✕ Error",
};

const getInitialTheme = () => {
  try {
    const saved = localStorage.getItem("codenest-theme");
    return saved === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
};

export default function App() {
  const [language, setLanguage] = useState("cpp");
  const [code, setCode] = useState(templates.cpp);
  const [input, setInput] = useState("");
  const [output, setOutput] = useState(
    "Your output will appear here after compilation."
  );

  const [status, setStatus] = useState("idle");
  const [runTime, setRunTime] = useState(null);
  const [backendStatus, setBackendStatus] = useState("Connecting...");
  const [isRunning, setIsRunning] = useState(false);
  const [theme, setTheme] = useState(getInitialTheme);

  // File management states
  const [fileName, setFileName] = useState("Main.cpp");
  const fileInputRef = useRef(null);

  // Theme change and save
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);

    try {
      localStorage.setItem("codenest-theme", theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((current) =>
      current === "dark" ? "light" : "dark"
    );
  };

  // Backend health check
  useEffect(() => {
    axios
      .get(`${API}/api/health`)
      .then(() => {
        setBackendStatus("Connected");
      })
      .catch((error) => {
        console.error("Backend connection error:", error);
        setBackendStatus("Disconnected");
      });
  }, []);

  // Language change
  const changeLanguage = (newLanguage) => {
    setLanguage(newLanguage);
    setCode(templates[newLanguage]);

    const extension =
      newLanguage === "cpp" ? "cpp" : newLanguage;

    setFileName(`Main.${extension}`);

    setOutput("Language changed. Ready to compile.");
    setStatus("idle");
    setRunTime(null);
  };

  // Save code to computer
  const handleSaveFile = () => {
    if (!code.trim()) {
      setOutput("Please write some code before saving.");
      setStatus("error");
      return;
    }

    const blob = new Blob([code], {
      type: "text/plain;charset=utf-8",
    });

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);
  };

  // Open code file from computer
  const handleOpenFile = async (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    try {
      const content = await file.text();
      const extension = file.name.split(".").pop()?.toLowerCase();

      if (!["c", "cpp", "java", "txt"].includes(extension)) {
        setOutput("Unsupported file type.");
        setStatus("error");
        return;
      }

      setCode(content);
      setFileName(file.name);

      if (["c", "cpp", "java"].includes(extension)) {
        setLanguage(extension);
      }

      setOutput("File opened successfully.");
      setStatus("idle");
      setRunTime(null);
    } catch (error) {
      console.error("File opening error:", error);
      setOutput("Unable to open this file.");
      setStatus("error");
    } finally {
      event.target.value = "";
    }
  };

  // Code execution
  const handleRun = async () => {
    if (!code.trim()) {
      setOutput("Please write some code first.");
      setStatus("error");
      setRunTime(null);
      return;
    }

    setIsRunning(true);
    setStatus("running");
    setRunTime(null);
    setOutput("Compiling and executing your code...");

    const startTime = performance.now();

    try {
      const response = await axios.post(
        `${API}/api/compiler/run`,
        {
          language,
          code,
          input,
        }
      );

      const result = response.data;

      if (result.success) {
        setStatus("success");
        setOutput(
          result.output ||
            "Program executed successfully. No output."
        );
      } else {
        setStatus("error");
        setOutput(
          result.output ||
            result.error ||
            result.message ||
            "Compilation or execution failed."
        );
      }
    } catch (error) {
      console.error("Code execution error:", error);

      setStatus("error");
      setOutput(
        error.response?.data?.message ||
          error.message ||
          "Unable to execute code."
      );
    } finally {
      setRunTime(
        Math.round(performance.now() - startTime)
      );
      setIsRunning(false);
    }
  };

  return (
    <div className="ide">
      <header className="ide-header">
        <div className="brand">
          <span className="brand-icon">&lt;/&gt;</span>
          <span>
            Code<span className="accent">Nest</span>
          </span>
        </div>

        <div className="header-right">
          <button
            type="button"
            className="theme-toggle"
            onClick={toggleTheme}
            title="Switch theme"
          >
            {theme === "dark" ? "☀ Light" : "🌙 Dark"}
          </button>

          <span className="connection">
            <span
              className={`dot ${
                backendStatus === "Connected" ? "online" : ""
              }`}
            />
            {backendStatus}
          </span>
        </div>
      </header>

      <main className="workspace">
        <section className="editor-panel">
          <div className="code-pane">
            <div className="toolbar">
              <div className="file-name">
                <span className="file-icon">●</span>
                <span>{fileName}</span>
              </div>

              <div className="toolbar-actions">
                <button
                  type="button"
                  className="file-button"
                  onClick={() =>
                    fileInputRef.current?.click()
                  }
                >
                  Open File
                </button>

                <button
                  type="button"
                  className="file-button save-button"
                  onClick={handleSaveFile}
                >
                  Save File
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".c,.cpp,.java,.txt"
                  hidden
                  onChange={handleOpenFile}
                />

                <LanguageSelector
                  language={language}
                  setLanguage={changeLanguage}
                />
              </div>
            </div>

            <div className="editor-area">
              <CodeEditor
                language={language}
                code={code}
                setCode={setCode}
                theme={theme}
              />
            </div>
          </div>

          <div className="io-pane">
            <div className="io-top">
              <button
                type="button"
                className="run-button"
                onClick={handleRun}
                disabled={
                  isRunning ||
                  backendStatus !== "Connected"
                }
              >
                {isRunning ? "Running..." : "▶ Run"}
              </button>
            </div>

            <div className="io-block input-block">
              <div className="panel-heading">
                <span>INPUT</span>
                <span className="panel-muted">
                  Program input
                </span>
              </div>

              <textarea
                className="input-area"
                placeholder="Enter your program input here..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
              />

              <div className="input-hint">
                If your code takes input, add it in the above box before
                running.
              </div>
            </div>

            <div className="io-block output-block">
              <div className="panel-heading">
                <span>OUTPUT</span>
                <span className="panel-muted">
                  Program execution result
                </span>

                {status !== "idle" && (
                  <div className="output-meta">
                    <span className={`status-badge ${status}`}>
                      {statusLabels[status]}
                    </span>

                    {runTime !== null &&
                      status !== "running" && (
                        <span className="run-time">
                          {runTime} ms
                        </span>
                      )}
                  </div>
                )}
              </div>

              <div className="output-area">
                <OutputConsole
                  output={status === "success" ? output : ""}
                  error={status === "error" ? output : ""}
                  success={
                    status === "success"
                      ? true
                      : status === "error"
                      ? false
                      : null
                  }
                  loading={isRunning}
                />
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="ide-footer">
        CodeNest <span>•</span> Multi-Language Compiler
      </footer>
    </div>
  );
}
