# Apply the clean source update and push to GitHub

1. Extract the downloaded ZIP.
2. Open PowerShell in the extracted folder and run:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\APPLY_CLEAN_TOKENPILOT_UPDATE.ps1 -ProjectRoot "C:\Users\malik\Projects\tokenpilot"
```

3. The installer backs up changed files under `.tokenpilot-backups`. It
   preserves the existing `.git` directory, remote, `.env.local`, and local
   dependencies. It does not upload or expose your API keys.
4. From your TokenPilot project folder, install the updated dependency set and
   run the checks:

```powershell
cd C:\Users\malik\Projects\tokenpilot
npm ci
npx tsc --noEmit
npm run lint
npm test
npm run build
```

5. Review the exact changes before committing:

```powershell
git status --short
git diff --stat
git diff --check
```

6. Confirm `.env.local` is not staged:

```powershell
git check-ignore .env.local
git status --short
```

7. Commit and push only after the checks pass:

```powershell
git add -A
git commit -m "chore: clean project and harden plain-English intake"
git push origin main
```

Do not commit `.env.local`, backups, downloaded ZIP/RAR files, `node_modules`,
or `.next`. If `git status` shows any secret/config file staged, unstage it
before pushing.
