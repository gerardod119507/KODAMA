# 2026-12-03 — Selección de dependencias y laboratorio

El propietario aprobó desarrollar la arquitectura de seis capas y pidió repositorios reales, públicos, económicamente utilizables y no incorporar todo indiscriminadamente.

Se verificaron las fuentes oficiales de XState, HassIL y NLP.js. Se eligió XState 5.33.4 para un laboratorio separado; v6 estaba en beta según su documentación. HassIL requiere Python: se toma su patrón de gramáticas, sin instalar su implementación. NLP.js tiene soporte español y herramientas de empaquetado web; su última publicación visible del módulo lang-es es alfa, por lo que primero se exige una prueba comparativa y no se añade a producción.

El laboratorio reutiliza el intérprete vigente, incorpora XState como gestor de estados, gramática de control original, validaciones, adaptadores ficticios de solo lectura y respuesta visual/voz opcional local. La instalación en el entorno de trabajo falló por DNS al acceder a npm; se prepara CI de la rama para realizar la instalación y comprobar pruebas, empaquetado y tamaño. No se han hecho mediciones ni pruebas de hardware en este momento. No se modifica main, el catálogo real ni Android. La integración posterior requiere superar las pruebas y validar el navegador.

Ver [laboratorio](../../experiments/voz-conversacional/README.md) y el workflow `.github/workflows/voz-laboratorio.yml`.