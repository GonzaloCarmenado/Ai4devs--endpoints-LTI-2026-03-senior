En este ejercicio vamos a trabajar algunos endpoints clave de LTI que nos permitirán manipular la lista de candidatos de una aplicación en una interfaz tipo kanban.

1. Descarga el repositorio base de Github
Apóyate en el repositorio base para este ejercicio:

AI4Devs-backend



2. Realiza el ejercicio
Tu misión en este ejercicio es crear dos nuevos endpoints que nos permitirán manipular la lista de candidatos de una aplicación en una interfaz tipo kanban.

GET /positions/:id/candidates
Este endpoint recogerá todos los candidatos en proceso para una determinada posición, es decir, todas las aplicaciones para un determinado positionID. Debe proporcionar la siguiente información básica:

Nombre completo del candidato (de la tabla candidate).

current_interview_step: en qué fase del proceso está el candidato (de la tabla application).

La puntuación media del candidato. Recuerda que cada entrevist (interview) realizada por el candidato tiene un score

PUT /candidates/:id/stage
Este endpoint actualizará la etapa del candidato movido. Permite modificar la fase actual del proceso de entrevista en la que se encuentra un candidato específico.



 

3. Entrega el ejercicio
Esperamos tu entrega como un pull request en el repositorio que  incluya:

Los cambios de rutas, controladores, tec. en la carpeta /backend

Un fichero prompts-iniciales.md en la carpeta prompts.

Para ello, debes seguir los siguientes pasos una vez ya tengas el repositorio preparado como se ha explicado en el paso anterior:

Completar el ejercicio: rellenar el prompt y el código necesario en backend

Crear una nueva rama para tu entregable con el nombre backend-iniciales

Hacer commit

⁠Git push

En la interfaz de tu repositorio te saldrá un aviso arriba para hacer ⁠Pull request

En caso de que falle, puedes enviar el proyecto en zip por correo a dago@lidr.es.

Si tienes dudas sobre el ejercicio, consúltalas en el grupo de whatsapp para que podamos apoyarte lo más rápido posible, y que otr@s compañer@s también la resuelvan.

Por último, no olvides añadir tus prompts en prompts.md dentro de la carpeta prompts. 
  

¡A por ello!