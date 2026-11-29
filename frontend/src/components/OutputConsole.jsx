
function formatDiagnosticLine(line, index) {
  const isError = /\berror:/i.test(line);
  const isWarning = /\bwarning:/i.test(line);
  const isLocation = /^[^:\n]+:\d+:\d+:/i.test(line);

  let className = "diagnostic-line";

  if (isError) className += " diagnostic-error";
  else if (isWarning) className += " diagnostic-warning";
  else if (isLocation) className += " diagnostic-location";

  return (
    <div className={className} key={index}>
      {line || "\u00A0"}
    </div>
  );
}

export default function OutputConsole({
  output = "",
  error = "",
  success = null,
  loading = false,
}) {
  const diagnostic = error || output;
  const hasError = Boolean(error);

  return (
    <div className="output-console">
      {loading ? (
        <pre>Compiling and executing your code...</pre>
      ) : hasError ? (
        <div className="diagnostic-container">
          <div className="diagnostic-header">
            <span>ERROR!</span>
            <span>Compilation Failed</span>
          </div>

          <div className="diagnostic-content">
            {diagnostic
              .split("\n")
              .map((line, index) => formatDiagnosticLine(line, index))}
          </div>
        </div>
      ) : output ? (
        <pre className="output-text">{output}</pre>
      ) : (
        <pre>Output will appear here.</pre>
      )}
    </div>
  );
}
