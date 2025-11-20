### Secrets Demo App

This is a minimal Node.js app that prints a secret. The secret can be provided from any of these sources (priority order):

1. Environment variable `APP_SECRET` (including values loaded from a local `.env` file)
2. A config file you supply (YAML or JSON). If the file is SOPS-encrypted, the app will try to decrypt it via the `sops` CLI.
3. HashiCorp Vault (KV secret engine v2 preferred, v1 fallback)

The app simply outputs the secret to stdout. In a real project, you would use the value to configure your application.

#### Prerequisites

- Node.js 18+ recommended
- Optional: `sops` CLI for decrypting encrypted config files
- Optional: HashiCorp Vault, see `VAULT_SETUP.md`

#### Install

```
npm install
```

#### 1) Use environment variable or `.env`

- Create a `.env` file (local only, not committed) using `.env.example` as a template:

```
APP_SECRET=super-secret-from-env
```

- Run the app:

```
npm start
```

You should see the secret printed. Alternatively, set the variable inline without `.env`:

```
$env:APP_SECRET = "super-secret-from-env"
npm start
```

#### 2) Use a plain config file (YAML/JSON)

- Create a plain YAML file, e.g. `config.plain.yaml` (this is ignored by `.gitignore`):

```yaml
# any of these keys work; the first found is used
APP_SECRET: super-secret-from-config
# or
# app:
#   secret: super-secret-from-config
# or
# secrets:
#   APP_SECRET: super-secret-from-config
```

- Run the app pointing to the file:

```
node index.js --config config.plain.yaml
```

You can also use JSON files or set `APP_CONFIG_FILE` environment variable instead of `--config`.

#### 2b) Use a SOPS-encrypted config file

This lets you commit an encrypted secrets file to Git safely. Only authorized users with the decryption keys can read it.

1. Install `sops` and generate an Age key (simple and cross-platform):

```
# Windows PowerShell example
winget install FiloSottile.age
winget install Mozilla.SOPS

age-keygen -o .\agekey.txt
$env:SOPS_AGE_KEY_FILE = "$pwd\agekey.txt"
```

2. Create a plain config first (same as `config.plain.yaml` above), then encrypt it:

```
sops -e config.plain.yaml > config.sops.yaml
```

3. Commit only the encrypted file `config.sops.yaml` to Git (plaintext is ignored by `.gitignore`).

4. Run the app against the encrypted file. The app auto-detects SOPS by content; you can also pass `--encrypted`:

```
node index.js --config config.sops.yaml --encrypted
```

If decryption works, you will see the secret printed. If it fails, ensure `sops` is installed, and `SOPS_AGE_KEY_FILE` (or other relevant KMS integration) is correctly configured on your machine.

#### 3) Use HashiCorp Vault

Follow `VAULT_SETUP.md` to install and run Vault (dev mode is fine for local testing), enable the KV secrets engine, and write your secret. Then set these environment variables and run the app:

```
$env:VAULT_ADDR = "http://127.0.0.1:8200"
$env:VAULT_TOKEN = "<your-token>"
# optional, defaults shown
$env:VAULT_KV_MOUNT = "secret"
$env:VAULT_KV_PATH = "myapp"
$env:VAULT_SECRET_KEY = "APP_SECRET"

node index.js
```

The app tries KV v2 path `secret/data/myapp` first, then falls back to KV v1 `secret/myapp`.

#### Configuration options

- CLI: `--config <path>` provides a YAML/JSON file. `--encrypted` forces SOPS decryption attempt.
- Env: `APP_CONFIG_FILE` alternative to `--config`.
- SOPS: Set `SOPS_AGE_KEY_FILE` or your preferred KMS. The app runs `sops -d <file>` under the hood.
- Vault:
  - `VAULT_ADDR` (required for Vault)
  - `VAULT_TOKEN` (required for Vault)
  - `VAULT_NAMESPACE` (optional, HCP/enterprise)
  - `VAULT_KV_MOUNT` (default `secret`)
  - `VAULT_KV_PATH` (default `myapp`)
  - `VAULT_SECRET_KEY` (default `APP_SECRET`)
  - `VAULT_CACERT` (path to CA; optional)
  - `VAULT_SKIP_VERIFY=1` to skip TLS verify (development only)

#### Notes

- Plaintext secret files like `config.plain.yaml` are ignored via `.gitignore`.
- An example encrypted file `secrets.sops.example.yaml` is provided as a template; it’s not decryptable as-is.
- This demo prints secrets to stdout for simplicity; avoid printing real secrets in production.
