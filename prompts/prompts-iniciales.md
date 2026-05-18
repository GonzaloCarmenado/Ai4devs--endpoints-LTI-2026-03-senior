# Prompts iniciales — Ejercicio endpoints LTI (Kanban ATS)

## Contexto del ejercicio

Implementar dos endpoints REST para el sistema ATS de LTI que permiten gestionar el tablero kanban de candidatos por posición:

1. `GET /positions/:id/candidates` — lista candidatos de una posición con su fase actual y puntuación media
2. `PUT /candidates/:id/stage` — mueve un candidato a otra fase del proceso

---

## Prompt 1 — Exploración y planificación

```
Explora el repositorio en D:\GIT\lidr\Ai4devs--endpoints-LTI-2026-03-senior y dame un mapa completo de:
1. Estructura de directorios y ficheros clave
2. Contenido de todos los ficheros dentro de docs/
3. Esquema Prisma completo (backend/prisma/schema.prisma)
4. Código fuente existente en backend/src (index.ts, rutas, controladores, servicios)

Necesito entender la arquitectura actual antes de añadir los nuevos endpoints.
```

---

## Prompt 2 — Implementación de los endpoints

```
Vamos a implementar los dos endpoints del ejercicio siguiendo la arquitectura existente (3 capas: routes → controllers → services).

Contexto del proyecto:
- Backend Express + TypeScript + Prisma 5 + PostgreSQL
- Arquitectura de 3 capas ya establecida en el código existente
- Schema Prisma: Candidate, Application, Position, InterviewStep, Interview (con campo score)

Endpoints a crear:

1. GET /positions/:id/candidates
   - Devuelve todos los candidatos con Application activa para esa posición
   - Campos: candidateId, applicationId, fullName (firstName + lastName), 
     currentInterviewStep (nombre del paso, no el ID), averageScore (media de Interview.score, null si no hay)
   - 404 si la posición no existe

2. PUT /candidates/:id/stage  (id = candidateId en URL)
   - Body: { applicationId: number, currentInterviewStep: number }
   - Actualiza Application.currentInterviewStep
   - Validaciones de negocio:
     a) La Application debe pertenecer al candidateId de la URL
     b) El nuevo InterviewStep debe pertenecer al mismo InterviewFlow de la Position
   - 400 con mensaje descriptivo si alguna validación falla

Ficheros a crear/modificar (siguiendo los patrones del código existente):
- CREAR: backend/src/application/services/positionService.ts
- CREAR: backend/src/presentation/controllers/positionController.ts
- CREAR: backend/src/routes/positionRoutes.ts
- MODIFICAR: backend/src/routes/candidateRoutes.ts (añadir PUT /:id/stage)
- MODIFICAR: backend/src/index.ts (registrar positionRoutes)

Buenas prácticas a aplicar (del doc de valoraciones anteriores con nota 7.6):
- Validar coherencia de negocio en la capa de servicio (el step pertenece al flow correcto)
- Manejo de errores con mensajes descriptivos distinguiendo errores de cliente vs servidor
- No exponer detalles de infraestructura en respuestas de error
- Código limpio sin comentarios redundantes
```

---

## Prompt 3 — Revisión de seguridad

```
Haz una revisión de seguridad de los cambios de la rama actual (backend-GC) frente a main.
Centra el análisis en los dos nuevos endpoints REST y en la configuración del servidor Express.

Para cada hallazgo indica:
- Descripción del problema
- Severidad (Crítica / Alta / Media / Baja)
- Fix concreto si tiene solución de bajo coste dentro del alcance del ejercicio
- Si no, clasifícalo como "deuda empresarial" con una nota de cómo se resolvería en producción

Guarda el resultado en docs/security-notes.md.
```

**Hallazgos aplicados en esta PR (extraídos de la revisión):**

| # | Hallazgo | Severidad | Fix |
|---|---|---|---|
| 1 | Credenciales hardcodeadas en `schema.prisma` | Alta | `env("DATABASE_URL")` |
| 2 | `.env` trackeado en git (regla comentada) | Alta | Activar `**/.env`, crear `.env.example` |
| 3 | CORS registrado después de las rutas | Media | Mover al primer middleware |
| 4 | Logger de auditoría registrado después de las rutas | Media | Mover antes de las rutas |
| 5 | `typeof` no descarta NaN/float en body del PUT | Media | `Number.isInteger(x) && x > 0` |
| 6 | CORS con origen hardcodeado | Baja | `process.env.ALLOWED_ORIGIN` con fallback |

---

## Prompt 4 — Preparación del PR

```
Prepara la entrega del ejercicio:
1. Crea la rama backend-GC (iniciales de Gonzalo Carmenado)
2. Añade al staging los ficheros del backend y la carpeta prompts
3. Crea un commit descriptivo
4. Haz push de la rama

Ficheros a incluir:
- backend/src/application/services/positionService.ts (nuevo)
- backend/src/presentation/controllers/positionController.ts (nuevo)
- backend/src/routes/positionRoutes.ts (nuevo)
- backend/src/routes/candidateRoutes.ts (modificado)
- backend/src/index.ts (modificado)
- backend/prisma/schema.prisma (fix: credenciales a variable de entorno)
- .gitignore (fix: excluir .env correctamente)
- .env.example (nuevo: plantilla sin credenciales reales)
- prompts/prompts-iniciales.md (nuevo)
- docs/api-tests.md (nuevo: casos de prueba documentados)
- docs/security-notes.md (nuevo: revisión de seguridad)
```

---

## Prompt 5 — Verificación final de la API

```
Tenemos el Docker (PostgreSQL) y el servidor backend levantados.
Ejecuta los 9 casos de prueba del fichero docs/api-tests.md en orden,
ya que algunos casos dependen del estado que dejan los anteriores (el Caso 5 modifica la BD
y el Caso 6 verifica ese cambio).

Para cada caso indica: HTTP status obtenido, body recibido, y si coincide con lo esperado.
```

**Resultado de la ejecución (2026-05-18):** 9/9 casos OK. Los `averageScore` del Caso 1
difieren de los valores del fichero (5 y 4 en lugar de 8.5 y 7) porque el seed actual tiene
un único `score` por candidato; el cálculo de la media es correcto.

---

## Decisiones técnicas tomadas

| Decisión | Alternativa descartada | Motivo |
|---|---|---|
| `positionService.ts` nuevo fichero | Añadir al `candidateService.ts` existente | SRP: responsabilidades separadas por dominio |
| Body con `applicationId` explícito en PUT | Solo `currentInterviewStep` | Un candidato puede tener varias aplicaciones activas; necesitamos identificar cuál |
| Validar que el step pertenece al flow | Solo verificar existencia del step | Evita datos incoherentes; mejora señalada en valoración anterior (7.6) |
| `averageScore: null` cuando no hay entrevistas | `averageScore: 0` | Semánticamente correcto: sin datos ≠ puntuación cero |
| HTTP 400 para errores de negocio | HTTP 422 | Consistencia con el patrón existente del proyecto |
