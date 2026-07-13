const fs = require('fs');
const path = require('path');

function findFiles(dir, filename) {
    let results = [];
    if (!fs.existsSync(dir)) return results;
    const list = fs.readdirSync(dir);
    list.forEach(file => {
        file = path.join(dir, file);
        const stat = fs.statSync(file);
        if (stat && stat.isDirectory()) {
            if (!file.includes('node_modules')) {
                results = results.concat(findFiles(file, filename));
            }
        } else {
            if (file.endsWith(filename)) results.push(file);
        }
    });
    return results;
}

console.log(findFiles('./src', 'auth.ts'));
console.log(findFiles('./src', 'Logo.tsx'));
