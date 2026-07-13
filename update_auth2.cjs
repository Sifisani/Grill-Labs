const fs = require('fs');
const path = require('path');

function replaceInDir(dir) {
    const files = fs.readdirSync(dir);
    for (const file of files) {
        const fullPath = path.join(dir, file);
        if (fs.statSync(fullPath).isDirectory()) {
            replaceInDir(fullPath);
        } else if (fullPath.endsWith('.ts') || fullPath.endsWith('.tsx')) {
            let content = fs.readFileSync(fullPath, 'utf8');
            let modified = false;

            if (content.includes('AuthContext')) {
                // Replace imports
                content = content.replace(/import\s*\{\s*AuthContext(?:,\s*AuthContextType)?\s*\}\s*from\s*['"]@ui\/contexts\/AuthContext['"];?/g, "import { useAuthStore } from '@infra/store/authStore';");
                content = content.replace(/useContext\(AuthContext\)/g, 'useAuthStore()');
                content = content.replace(/useContext\(AuthContext\)\s*as\s*AuthContextType/g, 'useAuthStore()');
                modified = true;
            }

            if (modified) {
                fs.writeFileSync(fullPath, content);
                console.log(`Updated Auth Store in ${fullPath}`);
            }
        }
    }
}

replaceInDir('./src');
