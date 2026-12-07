import { useEffect, useRef, useState } from "react";
import axios from "axios";
import CodeEditor from "./components/CodeEditor";
import LanguageSelector from "./components/LanguageSelector";
import OutputConsole from "./components/OutputConsole";

const API = "http://localhost:5000";

const MIN_FONT_SIZE = 12;
const MAX_FONT_SIZE = 24;
const DEFAULT_FONT_SIZE = 15;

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

const getInitialFontSize = () => {
  try {
    const saved = Number(localStorage.getItem("codenest-font-size"));
    if (saved >= MIN_FONT_SIZE && saved <= MAX_FONT_SIZE) {
      return saved;
    }
    return DEFAULT_FONT_SIZE;
  } catch {
    return DEFAULT_FONT_SIZE;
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

  // Settings states
  const [fontSize, setFontSize] = useState(getInitialFontSize);
  const [showSettings, setShowSettings] = useState(false);
  const settingsRef = useRef(null);

  // File management states
  const [fileName, setFileName] = useState("Main.cpp");
  const fileInputRef = useRef(null);
  const [showFilePanel, setShowFilePanel] = useState(false);

  // দুবার run হওয়া ঠেকানোর পাহারা (state-এর চেয়ে দ্রুত কাজ করে)
  const runningRef = useRef(false);
  // সবসময় সর্বশেষ run ফাংশন ধরে রাখে (shortcut-এর জন্য)
  const runShortcutRef = useRef(() => {});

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
    setTheme((current) => (current === "dark" ? "light" : "dark"));
  };

  // Font size save
  useEffect(() => {
    try {
      localStorage.setItem("codenest-font-size", String(fontSize));
    } catch {
      // Ignore storage errors
    }
  }, [fontSize]);

  const changeFontSize = (delta) => {
    setFontSize((current) =>
      Math.min(MAX_FONT_SIZE, Math.max(MIN_FONT_SIZE, current + delta))
    );
  };

  // Settings বক্সের বাইরে ক্লিক বা Esc চাপলে বন্ধ করা
  useEffect(() => {
    if (!showSettings) return undefined;

    const handleOutsideClick = (event) => {
      if (
        settingsRef.current &&
        !settingsRef.current.contains(event.target)
      ) {
        setShowSettings(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setShowSettings(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [showSettings]);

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

    const extension = newLanguage === "cpp" ? "cpp" : newLanguage;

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
    if (runningRef.current) return;

    if (!code.trim()) {
      setOutput("Please write some code first.");
      setStatus("error");
      setRunTime(null);
      return;
    }

    runningRef.current = true;
    setIsRunning(true);
    setStatus("running");
    setRunTime(null);
    setOutput("Compiling and executing your code...");

    const startTime = performance.now();

    try {
      const response = await axios.post(`${API}/api/compiler/run`, {
        language,
        code,
        input,
      });

      const result = response.data;

      if (result.success) {
        setStatus("success");
        setOutput(
          result.output || "Program executed successfully. No output."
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
      setRunTime(Math.round(performance.now() - startTime));
      setIsRunning(false);
      runningRef.current = false;
    }
  };

  // প্রতিবার render-এ সর্বশেষ handleRun ref-এ রাখা
  useEffect(() => {
    runShortcutRef.current = () => {
      if (isRunning || backendStatus !== "Connected") return;
      handleRun();
    };
  });

  // Ctrl + Enter (Mac এ Cmd + Enter) দিয়ে Run — editor-এর বাইরের জন্য
  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
        event.preventDefault();
        if (!event.repeat) {
          runShortcutRef.current();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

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
          <aside className="file-sidebar" style={{ position: "relative" }}>
            {/* File actions */}
            <button
              type="button"
              className={`sidebar-icon-button ${showFilePanel ? "active" : ""}`}
              onClick={() => {
                setShowFilePanel((current) => !current);
                setShowSettings(false);
              }}
              title="File actions"
              aria-label="Toggle file actions"
              aria-expanded={showFilePanel}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H10l2 2h6.5A1.5 1.5 0 0 1 20 7.5v11a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5z" />
                <path d="M4 8h16" />
              </svg>
            </button>

            {/* Settings (⚙) — ফোল্ডার আইকনের নিচে */}
            <div
              className="settings-wrapper"
              ref={settingsRef}
              style={{
                position: "absolute",
                bottom: "16px",
                left: "50%",
                transform: "translateX(-50%)",
              }}
            >
              <button
                type="button"
                className={`sidebar-icon-button ${
                  showSettings ? "active" : ""
                }`}
                onClick={() => {
                  setShowSettings((current) => !current);
                  setShowFilePanel(false);
                }}
                title="Settings"
                aria-label="Open settings"
                aria-expanded={showSettings}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
                </svg>
              </button>

              {showSettings && (
                <div className="settings-popover" role="dialog">
                  <div className="settings-heading">SETTINGS</div>

                  <div className="settings-row">
                    <span className="settings-label">Editor font size</span>

                    <div className="font-stepper">
                      <button
                        type="button"
                        onClick={() => changeFontSize(-1)}
                        disabled={fontSize <= MIN_FONT_SIZE}
                        aria-label="Decrease font size"
                      >
                        −
                      </button>
                      <span className="font-value">{fontSize}px</span>
                      <button
                        type="button"
                        onClick={() => changeFontSize(1)}
                        disabled={fontSize >= MAX_FONT_SIZE}
                        aria-label="Increase font size"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="settings-reset"
                    onClick={() => setFontSize(DEFAULT_FONT_SIZE)}
                    disabled={fontSize === DEFAULT_FONT_SIZE}
                  >
                    Reset to default ({DEFAULT_FONT_SIZE}px)
                  </button>
                </div>
              )}
            </div>
          </aside>

          {showFilePanel && (
            <div className="file-panel">
              <div className="file-panel-heading">
                <span>FILE ACTIONS</span>
                <button
                  type="button"
                  className="file-panel-close"
                  onClick={() => setShowFilePanel(false)}
                  aria-label="Close file panel"
                  title="Close"
                >
                  ×
                </button>
              </div>

              <button
                type="button"
                className="file-panel-action"
                onClick={() => fileInputRef.current?.click()}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M3.5 7.5A1.5 1.5 0 0 1 5 6h5l2 2h7A1.5 1.5 0 0 1 20.5 9.5v8A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5z" />
                  <path d="M12 11v5m-2-2 2 2 2-2" />
                </svg>
                <span>
                  <strong>Open File</strong>
                  <small>Open a file from your computer</small>
                </span>
              </button>

              <button
                type="button"
                className="file-panel-action save-file-action"
                onClick={handleSaveFile}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M5 4.5h12l2.5 2.5v12A1.5 1.5 0 0 1 18 20.5H6A1.5 1.5 0 0 1 4.5 19V6A1.5 1.5 0 0 1 6 4.5z" />
                  <path d="M8 4.5v5h8v-5M8 20v-7h8v7" />
                </svg>
                <span>
                  <strong>Save File</strong>
                  <small>Download your current code</small>
                </span>
              </button>

              <div className="file-panel-current">
                <span>Current file</span>
                <strong>{fileName}</strong>
              </div>
            </div>
          )}

          <div className="code-pane">
            <div className="toolbar">
              <div className="file-name">
                <span className="file-icon">●</span>
                <span>{fileName}</span>
              </div>

              <div className="toolbar-actions">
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
                fontSize={fontSize}
                onRun={() => runShortcutRef.current()}
              />
            </div>
          </div>

          <div className="io-pane">
            <div className="io-top">
              <button
                type="button"
                className="run-button"
                onClick={handleRun}
                disabled={isRunning || backendStatus !== "Connected"}
                title="Run (Ctrl + Enter)"
              >
                {isRunning ? (
                  <>
                    <span className="spinner" aria-hidden="true" />
                    Running...
                  </>
                ) : (
                  "▶ Run"
                )}
              </button>

              <span className="shortcut-hint">
                <kbd>Ctrl</kbd> + <kbd>Enter</kbd>
              </span>
            </div>

            <div className="io-block input-block">
              <div className="panel-heading">
                <span>INPUT</span>
                <span className="panel-muted">Program input</span>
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
                <span className="panel-muted">Program execution result</span>

                {status !== "idle" && (
                  <div className="output-meta">
                    <span className={`status-badge ${status}`}>
                      {statusLabels[status]}
                    </span>

                    {runTime !== null && status !== "running" && (
                      <span className="run-time">{runTime} ms</span>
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