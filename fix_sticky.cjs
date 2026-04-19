const fs = require('fs');
let code = fs.readFileSync('src/components/StickyHeader.tsx', 'utf8');

// The file should cleanly end after the FIRST export default StickyHeader;
const boundary = 'export default StickyHeader;';
const index = code.indexOf(boundary);
if (index !== -1) {
  code = code.substring(0, index + boundary.length) + '\n';
  fs.writeFileSync('src/components/StickyHeader.tsx', code);
  console.log('Fixed.');
}
