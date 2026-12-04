'use strict';

const {setTimeout: pausa} = require('node:timers/promises');

async function comprobar() {
  const [puerto, url] = process.argv.slice(2);
  const inspector = 'http://127.0.0.1:' + puerto;
  const limite = Date.now() + 30000;
  let conexion, ultimo;
  try {
    while (Date.now() < limite) {
      if (!conexion) {
        const paginas = await fetch(inspector + '/json/list').then(r => r.json());
        const pagina = paginas.find(p => p.type === 'page' && p.url === url);
        if (!pagina) {
          await pausa(100);
          continue;
        }
        conexion = new WebSocket(pagina.webSocketDebuggerUrl);
        await new Promise((resolve, reject) => {
          conexion.addEventListener('open', resolve, {once: true});
          conexion.addEventListener('error', reject, {once: true});
        });
      }
      ultimo = await new Promise((resolve, reject) => {
        const cancelar = setTimeout(() => reject(Error('Chromium no respondió a la prueba')), 4000);
        conexion.addEventListener('message', evento => {
          clearTimeout(cancelar);
          const respuesta = JSON.parse(evento.data);
          if (respuesta.error) reject(Error(respuesta.error.message));
          else resolve(respuesta.result?.result?.value);
        }, {once: true});
        conexion.send(JSON.stringify({
          id: 1, method: 'Runtime.evaluate',
          params: {
            returnByValue: true,
            expression: 'Object.fromEntries(Object.entries(document.documentElement?.dataset || {}).filter(([k]) => k.startsWith("lab")))',
          },
        }));
      });
      if (ultimo?.labTest === 'ok') {
        console.log(JSON.stringify(ultimo));
        return;
      }
      if (ultimo?.labTest === 'fail') throw Error(ultimo.labError);
      await pausa(100);
    }
    throw Error('Chromium no terminó la prueba: ' + JSON.stringify(ultimo));
  } finally {
    conexion?.close();
  }
}

comprobar().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
