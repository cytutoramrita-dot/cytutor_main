
const express = require('express');
const path = require('path');
const fs = require('fs');
const { execFileSync } = require('child_process');

const app = express();
const PORT = 3000;
const ROOT = __dirname;
const GIT_DIR = path.join(ROOT, '.git');
const FLAG_FILE = path.join(ROOT, 'flag.txt');

function git(args) {
  execFileSync('git', args, { cwd: ROOT, stdio: 'ignore' });
}

function prepareGitHistory() {
  // Create the history once when each container starts.
  if (fs.existsSync(GIT_DIR)) return;

  const flag = process.env.FLAG || 'Cytutor{local_test_flag}';

  // First commit: accidentally include the secret flag.
  fs.writeFileSync(FLAG_FILE, flag + '\n');

  git(['init']);
  git(['config', 'user.name', 'CyTutor Challenge']);
  git(['config', 'user.email', 'challenge@cytutor.local']);

  git([
    'add', 'server.js', 'public', 'package.json',
    'package-lock.json', 'Dockerfile', 'README.md',
    'Description.md', 'flag.txt'
  ]);

  git(['commit', '-m', 'Add application files and secret flag']);

  // Second commit: remove the flag from the current version.
  fs.unlinkSync(FLAG_FILE);
  git(['add', '-u', '--', 'flag.txt']);
  git(['commit', '-m', 'Remove sensitive flag before deployment']);
}

prepareGitHistory();

app.use(express.static(path.join(ROOT, 'public')));

// Intentionally vulnerable: expose the Git repository.
app.use('/.git', express.static(GIT_DIR));

app.get('/', (req, res) => {
  res.sendFile(path.join(ROOT, 'public', 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Git Challenge running on port ${PORT}`);
  console.log('Warning: .git is intentionally exposed.');
});
