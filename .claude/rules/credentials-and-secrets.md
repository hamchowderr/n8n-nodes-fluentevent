---
paths: ["credentials/**", "nodes/**", "test/**", ".github/**"]
---
# Credentials and secrets

- Credential classes have a `test` request against a cheap authenticated endpoint, a `documentationUrl` pointing at the README's credential section (replace the scaffold's `github.com/org/...` placeholder), an `icon`, and `typeOptions.password: true` on sensitive fields only.
- OAuth2 credential classes have `OAuth2` in the class name, `name` and `displayName`, and `extends = ['oAuth2Api']`.
- Authentication is applied only by the credential. Never build auth headers in node code.
- Node code never reads environment variables or the filesystem; everything comes from parameters and credentials.
- No secrets in code, tests, fixtures, the README or commits. Fixtures use obviously fake values (`test-key-000`).
- Live testing: use the test site nodes-lab.anypress.site (FluentEvent 1.3.0, permanent test calendars, events and guests), never a live events site for write tests. The lab's WordPress application password is in Infisical (Otaku Solutions project, env prod, `/n8n-nodes-fluentcrm`, shared by the Fluent nodes). Credentials go into n8n through its REST API or credential screen only. Never print a secret value.
