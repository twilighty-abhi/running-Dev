# Security policy

Please do not open a public issue for a vulnerability. Use GitHub's private form:
[report a vulnerability](https://github.com/twilighty-abhi/running-Dev/security/advisories/new).

Include the steps to reproduce and the impact. This is a volunteer project, so there is no guaranteed response time.
Fixes go to `main`, the only supported version.

## What matters

- **The website** is static. It has no accounts, no server and no tracking. Progress is kept in the reader's browser.
  Content is rendered from files in this repository, and raw HTML in Markdown is escaped. A way to run script through
  content or an imported progress file is a vulnerability.
- **The build and release pipeline.** Reports about GitHub Actions, dependencies or the Pages deploy are welcome.
- **Advice in a lesson that would make a reader's system less safe** is a content bug. Report it as a
  [content issue](https://github.com/twilighty-abhi/running-Dev/issues/new?template=content.yml), unless publishing the
  details would put someone at risk.
