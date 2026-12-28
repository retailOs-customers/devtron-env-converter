# Devtron env converter

Paste a Devtron env block and get `.env` lines for `.env.local`, or JSON for a secret in AWS Secrets Manager (Plaintext tab), with every name and value as a string.

Live: https://retailos-customers.github.io/devtron-env-converter/ (add `#aws` to open it on the AWS format)

It reads a `- name / value` list, a ConfigMap/Secret `KEY: value` map, `KEY=value` lines, JSON, and build arguments copied from Devtron's screen (the name on one line, its value on the next). Several blocks can be pasted one after the other. When a name repeats with another value, the last one wins and the page says so.

Runs only in the browser. Nothing is sent anywhere or saved.

Test: `node test.mjs`
