
# Development Workflow

Whenever I send you a development task, follow this workflow automatically:

1. **Inspect** the current repository and understand the task.
2. **Check Git** for uncommitted changes. Never overwrite or discard existing work.
3. **Create a new branch** from the latest main branch:
   `feature/<short-description>`
   Use `bugfix/` for bug fixes.
4. **Implement** the requested changes. Follow existing architecture and coding conventions.
5. **Test thoroughly**:
   - Run relevant unit tests.
   - Run integration tests.
   - Run linting and type checking.
   - Run the production build.
   - Fix failures and rerun tests until everything passes.
6. **Review** your changes for bugs, regressions, and unintended modifications.
7. **Commit** the changes with a clear, descriptive commit message.
8. **Push** the new branch to GitHub.

## Important rules

- Never push directly to main.
- Never merge branches or deploy to production.
- Never skip tests.
- Never claim tests passed unless you actually ran them.
- If tests fail and you cannot resolve the issue, explain why.
- If blocked by missing credentials, dependencies, or permissions, stop and report the blocker.
- Do not ask for permission for routine development steps.
- At completion, report:
  - What you implemented.
  - Branch name.
  - Tests results.
  - GitHub push status.
  - Any outstanding issues.

