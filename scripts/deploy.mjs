// Testuje, buduje i publikuje dist/ na gałęzi gh-pages. Uruchom: npm run deploy
import { execSync } from 'node:child_process';
import { rmSync, writeFileSync } from 'node:fs';
const sh = (c, cwd) => execSync(c, { stdio: 'inherit', cwd });
const remote = execSync('git remote get-url origin').toString().trim(), rev = execSync('git rev-parse --short HEAD').toString().trim();
sh('npm test'); sh('npm run build'); sh('npm run test:e2e');
writeFileSync('dist/.nojekyll', ''); rmSync('dist/.git', { recursive: true, force: true });
sh('git init -q -b gh-pages', 'dist'); sh('git add -A', 'dist');
sh(`git -c user.name=deploy -c user.email=deploy@localhost commit -q -m "Deploy ${rev}"`, 'dist');
sh(`git push -f -q ${remote} gh-pages`, 'dist'); rmSync('dist/.git', { recursive: true, force: true });
