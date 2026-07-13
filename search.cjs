const fs = require('fs');
const path = require('path');

function searchFiles(dir, searchString) {
    let results = [];
    if (!fs.existsSync(dir)) return results;
    const list = fs.readdirSync(dir);
    list.forEach(file => {
        file = path.join(dir, file);
        const stat = fs.statSync(file);
        if (stat && stat.isDirectory()) {
            results = results.concat(searchFiles(file, searchString));
        } else {
            try {
                const content = fs.readFileSync(file, 'utf8');
                if (content.includes(searchString)) results.push(file);
            } catch (e) {}
        }
    });
    return results;
}

console.log(searchFiles('node_modules/.vite', 'AuthService'));
