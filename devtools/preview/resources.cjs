// Única lista de URL autorizadas; los SRI principales proceden del HTML protegido.
const resources = Object.freeze([
  { file: 'jquery-3.7.1.min.js', url: 'https://code.jquery.com/jquery-3.7.1.min.js', sri: 'sha384-1H217gwSVyLSIfaLxHbE7dRb3v4mYCKbpQvzx0cegeju1MVsGrX5xXxAvs/HgeFs' },
  { file: 'ace.js', url: 'https://cdnjs.cloudflare.com/ajax/libs/ace/1.23.4/ace.js', sri: 'sha384-xRlX0prl5IHn6hnyTWACZ3YkCwHl81dCJJat/aSfNaVgj1kcnAzD64V3UiT3gqrh' },
  { file: 'skulpt.min.js', url: 'https://cdn.jsdelivr.net/npm/skulpt@1.2.0/dist/skulpt.min.js', sri: 'sha384-xKdsXwmsmIOznHB5nMknv/xlle/iCeNcEabalNUx5oSJIBHdxM1Qfnb50Y/w1zRU' },
  { file: 'skulpt-stdlib.js', url: 'https://cdn.jsdelivr.net/npm/skulpt@1.2.0/dist/skulpt-stdlib.js', sri: 'sha384-b3ccRbwiT8uaTe6Waa6GHLF96Yp3wDxTEVKf885pMqeZUqj4hG2zY3rwMD7WmX1g' },
  { file: 'mode-python.js', url: 'https://cdnjs.cloudflare.com/ajax/libs/ace/1.23.4/mode-python.js' },
  { file: 'theme-chrome.js', url: 'https://cdnjs.cloudflare.com/ajax/libs/ace/1.23.4/theme-chrome.js' }
].map(Object.freeze));

// cdnjs publica el SRI por archivo de cada versión fija. Solo se consulta al preparar.
const aceMetadataUrl = 'https://api.cdnjs.com/libraries/ace/1.23.4?fields=name,version,files,sri';
module.exports = { resources, aceMetadataUrl };
