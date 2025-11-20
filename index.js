// Simple secrets demo app
// Sources (in priority order):
// 1) Environment variable APP_SECRET (via process.env or .env file)
// 2) Config file (YAML/JSON) provided via --config path or APP_CONFIG_FILE env
//    - If the file looks like a SOPS-encrypted file or --encrypted flag is provided,
//      the app will try to decrypt it using the `sops` CLI on the system PATH.
// 3) HashiCorp Vault (KV), configured by VAULT_* environment variables or config file `vault` section

const fs = require('fs');
const path = require('path');
const cp = require('child_process');
const yaml = require('js-yaml');

require('dotenv').config();

function fileExists(p) {
  try { return fs.existsSync(p); } catch { return false; }
}

function tryParseYamlOrJson(text, sourcePath) {
  const ext = (sourcePath || '').toLowerCase();
  try {
    if (ext.endsWith('.json')) return JSON.parse(text);
  } catch (e) { /* fallthrough to yaml */ }
  try {
    return yaml.load(text);
  } catch (e) {
    throw new Error(`Failed to parse config (${sourcePath || 'inline'}): ${e.message}`);
  }
}

function loadConfig() {
  const configPath = process.env.CONFIG_FILE;
  const fullPath = path.resolve(process.cwd(), configPath);
  if (!fileExists(fullPath)) throw new Error(`Config file not found: ${fullPath}`);

  let raw = fs.readFileSync(fullPath, 'utf8');
  const obj = tryParseYamlOrJson(raw, fullPath) || {};
  return obj;
}

async function readFromVault(cfg) {
  const vaultCfg = Object.assign(
    {
      addr: process.env.VAULT_ADDR,
      token: process.env.VAULT_TOKEN,
      namespace: process.env.VAULT_NAMESPACE,
      kvMount: process.env.VAULT_KV_MOUNT || 'secret',
      kvPath: process.env.VAULT_KV_PATH || 'myapp',
      secretKey: process.env.VAULT_SECRET_KEY || 'SECRET_KEY',
      caCert: process.env.VAULT_CACERT,
      skipTlsVerify: process.env.VAULT_SKIP_VERIFY === '1',
    },
    (cfg && cfg.vault) || {}
  );

  let vault;
  try {
    const opts = { apiVersion: 'v1', endpoint: vaultCfg.addr, token: vaultCfg.token };
    if (vaultCfg.namespace) opts.namespace = vaultCfg.namespace;
    if (vaultCfg.caCert) process.env.VAULT_CACERT = vaultCfg.caCert;
    if (vaultCfg.skipTlsVerify) process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
    vault = require('node-vault')(opts);
  } catch (e) {
    console.error('Failed to initialize Vault client:', e.message);
    return undefined;
  }

  const key = vaultCfg.secretKey;
  const mount = vaultCfg.kvMount.replace(/^\/+|\/+$/g, '');
  const p = vaultCfg.kvPath.replace(/^\/+|\/+$/g, '');

    const v2Path = `${mount}/data/${p}`;
    const resp = await vault.read(v2Path);
    const data = resp && resp.data && resp.data.data;
    if (data && Object.prototype.hasOwnProperty.call(data, key)) {
      return data[key];
    }

}

async function main() {

    const envSecret = process.env.SECRET_KEY;
    console.log(envSecret);


    let cfg = null;
    try {
        cfg = loadConfig();
    } catch (e) {
        console.error(e.message);
    }
    const cfgSecret = cfg.SECRET_KEY;
    console.log(cfgSecret);

  try {
    const fromVault = await readFromVault(cfg);
    if (typeof fromVault === 'string' && fromVault.length > 0) {
      console.log(fromVault);
      return;
    }
  } catch (e) {
    console.error('Vault error:', e.message);
  }

}

main();
