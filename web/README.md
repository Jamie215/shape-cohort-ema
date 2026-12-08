# SHAPE Cohort EMA web app

The check-in app that runs inside EmPOWER's portal. Setup, commands and the
reasons behind the stack are in the [main README](../README.md).

- [Integration guide for EmPOWER](docs/INTEGRATION.md)
- [Developer handoff](docs/HANDOFF.md)
- [Verification report](docs/VERIFICATION.md)
- [Design review and decisions](docs/DESIGN_REVIEW.md)
- [Screen previews](docs/PREVIEWS.md)

Quick start (Node.js 24, pnpm 11.19.0):

```bash
pnpm install --frozen-lockfile
```

```bash
pnpm dev
```

Test configurations live in `dev-config/`. Add a JSON file there and it
appears in the preview's picker. Check one with
`pnpm validate-config dev-config/your-file.json`. Fictional people only.
