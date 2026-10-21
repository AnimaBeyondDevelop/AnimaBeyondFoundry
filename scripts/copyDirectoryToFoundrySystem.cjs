/* eslint-disable import/no-extraneous-dependencies,no-console,@typescript-eslint/no-var-requires */

const { execSync } = require('child_process');
const path = require('path');
const chalk = require('chalk');
const fs = require('fs-extra');

const directory = process.argv[2] ?? 'animabf';
let destPath;

// Windows port: foundryconfig.json takes priority (so a Windows-side fvtt install can't
// redirect the build to another Foundry); fvtt CLI is only used as a fallback.
function readDestPathFromConfig() {
  try {
    const { destPath: configured } = fs.readJSONSync('foundryconfig.json');
    return configured && String(configured).trim() ? String(configured).trim() : null;
  } catch {
    return null;
  }
}

destPath = readDestPathFromConfig();

if (destPath) {
  console.log(chalk.yellow(`Using destPath from foundryconfig.json: ${destPath}`));
} else {
  console.log(chalk.yellow('Trying to use fvtt to get dataPath...'));
  try {
    const dataPath = execSync('fvtt configure get dataPath', { encoding: 'utf8' }).trim();
    if (!dataPath || dataPath === 'undefined') {
      throw new Error('Error: fvtt not configured!');
    }
    destPath = path.join(dataPath, 'Data', 'systems');
  } catch (e) {
    console.error(
      chalk.red('Could not resolve destPath: set it in foundryconfig.json or configure fvtt.')
    );
    process.exit(1);
  }
}

try {
  fs.rmSync(path.join(destPath, directory), { recursive: true, force: true });
} catch {
  // ignore
}

try {
  // fs-extra copySync is cross-platform (replaces `cp -r $(pwd)/dist ...`)
  fs.copySync(path.resolve('dist'), path.join(destPath, directory));
  console.log(chalk.green(`Directory ${directory} copied into ${destPath}\n\n`));
} catch (e) {
  console.error(chalk.red(e.stack));
  process.exit(1);
}
