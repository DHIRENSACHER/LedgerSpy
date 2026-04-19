const fs = require('fs');
let code = fs.readFileSync('src/components/ForensicDashboard.tsx', 'utf8');
code = code.replace(/const WarningBanner: React\.FC<\{ message: string; onDismiss: \(\) => void \}> = \(\{ message, onDismiss \}\) => \([\s\S]*?\n\);\n\n/g, '');
code = code.replace(/  const \[warningDismissed, setWarningDismissed\] = React\.useState\(false\);\n/g, '');
code = code.replace(/  React\.useEffect\(\(\) => \{\n    setWarningDismissed\(false\);\n  \}, \[tAccount\]\);\n\n/g, '');
code = code.replace(/  const showReconWarning =\n    !warningDismissed &&\n    reconciliationOverride &&\n    !!tAccount &&\n    !tAccount\.metadata\.isReconciled;\n\n/g, '');
fs.writeFileSync('src/components/ForensicDashboard.tsx', code);
