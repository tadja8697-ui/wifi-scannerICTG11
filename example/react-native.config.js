const path = require('path');
const pkg = require('../package.json');

module.exports = {
  dependency: {
    platforms: {
      android: {
        // Force le chemin du composant natif pour le lier correctement
        sourceDir: './android', 
      },
    },
  },
};
