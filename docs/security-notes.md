# Notas de seguridad — LTI ATS API

Resultado de la revisión de seguridad sobre los endpoints `GET /positions/:id/candidates` y `PUT /candidates/:id/stage`.

Se distinguen dos grupos:

- **Aplicado** — problemas corregidos en esta PR porque tienen solución de bajo coste y no requieren infraestructura adicional.
- **Deuda empresarial** — lo que haríamos obligatoriamente en un proyecto real pero que está fuera del alcance de este ejercicio de clase.

---

## Aplicado en esta PR

### 1. Credenciales hardcodeadas en `schema.prisma`

**Problema:** La cadena de conexión a la DB estaba literal en el fichero de esquema, que va a control de versiones.

**Fix:** `schema.prisma` ahora usa `env("DATABASE_URL")`. La URL real vive en `.env` (excluido de git).

---

### 2. `.env` trackeado en git

**Problema:** El `.gitignore` tenía la regla comentada (`# **/.env`), por lo que las credenciales se versionaban.

**Fix:** Activada la regla `**/.env`. Creado `.env.example` con valores de plantilla para que el equipo pueda hacer onboarding sin copiar credenciales reales.

---

### 3. CORS registrado después de las rutas

**Problema:** En Express, los middlewares se ejecutan en orden de registro. El CORS estaba declarado *tras* las rutas, por lo que los headers `Access-Control-*` no se enviaban en las respuestas de negocio.

**Fix:** CORS movido al primer middleware, antes de cualquier ruta.

---

### 4. Logger de peticiones registrado después de las rutas

**Problema:** El `console.log` de auditoría tampoco llegaba a ejecutarse en peticiones que terminaban en un route handler (que no llaman a `next()`). En la práctica, ninguna llamada a `/candidates` o `/positions` se logueaba.

**Fix:** Logger movido antes de las rutas.

---

### 5. Validación de enteros insuficiente en el body del PUT

**Problema:** `typeof x !== 'number'` acepta `NaN`, floats (`1.5`) e `Infinity` porque todos son de tipo `number` en JavaScript. Un float como `applicationId: 1.5` llegaba al ORM y podía causar un error no controlado.

**Fix:** Reemplazado por `Number.isInteger(x) && x > 0`, que descarta NaN, floats, negativos y cero.

---

### 6. CORS con origen configurable por entorno

**Problema:** El origen permitido era el string literal `"http://localhost:3000"`, que falla en cualquier entorno que no sea desarrollo local.

**Fix:** Se lee de `process.env.ALLOWED_ORIGIN` con fallback a `localhost:3000`. El valor correcto para cada entorno se establece en su respectivo `.env`.

---

## Deuda empresarial — lo haríamos distinto en producción

### A. Autenticación en todos los endpoints · Crítico

**Problema actual:** Todos los endpoints son públicos. Cualquier persona con acceso a la red puede leer la lista de candidatos de cualquier posición o mover candidatos entre fases sin necesidad de ninguna credencial.

**En empresa:**
- Middleware JWT (`express-jwt` o equivalente) aplicado a nivel de router antes de los handlers.
- Token emitido por un servidor de autorización (Auth0, Keycloak, AWS Cognito…).
- Todos los endpoints requieren cabecera `Authorization: Bearer <token>`.

```typescript
// Ejemplo con express-jwt
import { expressjwt } from 'express-jwt';

const auth = expressjwt({
  secret: process.env.JWT_SECRET!,
  algorithms: ['RS256'],
});

router.get('/:id/candidates', auth, getCandidatesByPosition);
```

---

### B. Autorización a nivel de objeto (IDOR) · Crítico

**Problema actual:** Aunque autenticases, el servicio no verifica que el usuario que llama pertenezca a la empresa dueña de la posición. Un empleado de la empresa A podría leer los candidatos de la empresa B.

**En empresa:**
- Propagar la identidad del usuario autenticado (`req.user`) hasta la capa de servicio.
- Verificar `position.companyId === req.user.companyId` antes de devolver datos.
- Devolver 403 (no 404) si la posición existe pero no pertenece al llamante, para no filtrar existencia de recursos.

```typescript
// En positionService.ts
export const getCandidatesByPositionId = async (
  positionId: number,
  callerCompanyId: number
): Promise<CandidateForPosition[]> => {
  const position = await prisma.position.findUnique({ where: { id: positionId } });
  if (!position) throw new Error('Position not found');
  if (position.companyId !== callerCompanyId) throw new Error('Forbidden');
  // ...
};
```

---

### C. DTO explícitos en las respuestas (Data Over-Exposure) · Alto

**Problema actual:** `updateApplicationStage` devuelve directamente el objeto Prisma, que incluye campos internos como `notes` (comentarios del reclutador), FKs en crudo (`positionId`, `currentInterviewStep` como entero) y `applicationDate`. Si en el futuro se amplía el `include`, los nuevos campos llegarán al cliente sin revisión.

**En empresa:**
- Definir interfaces de respuesta explícitas (DTOs).
- Mapear el resultado del ORM al DTO antes de serializar.
- Nunca pasar objetos ORM directamente a `res.json()`.

```typescript
interface UpdateStageResponse {
  applicationId: number;
  candidateName: string;
  newStep: string;
}

function toUpdateStageResponse(data: PrismaResult): UpdateStageResponse {
  return {
    applicationId: data.id,
    candidateName: `${data.candidate.firstName} ${data.candidate.lastName}`,
    newStep: data.interviewStep.name,
  };
}
```

---

### D. Singleton de PrismaClient · Medio

**Problema actual:** `new PrismaClient()` se instancia en `positionService.ts`, en cada modelo de dominio y en `index.ts`. Cada instancia abre su propio connection pool. Con tráfico sostenido, se agota el límite de conexiones de PostgreSQL (por defecto: 100).

**En empresa:**
```typescript
// src/infrastructure/prisma.ts
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
export default prisma;
```
Todos los servicios y modelos importan esta instancia única.

---

### E. Cabeceras de seguridad HTTP · Medio

**Problema actual:** No se envían cabeceras defensivas básicas.

**En empresa:** Añadir `helmet` como primer middleware:

```typescript
import helmet from 'helmet';
app.use(helmet()); // X-Content-Type-Options, X-Frame-Options, HSTS, CSP…
```

---

### F. Rate limiting · Medio

**Problema actual:** No hay límite de peticiones por IP o por usuario. Los endpoints de lectura de candidatos pueden usarse para exfiltrar datos en masa con peticiones concurrentes.

**En empresa:**

```typescript
import rateLimit from 'express-rate-limit';

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/', apiLimiter);
```

---

### G. Logging estructurado y trazabilidad · Medio

**Problema actual:** `console.log` plano, sin nivel de severidad ni formato estructurado. No hay correlación entre petición y respuesta. No hay `requestId` para rastrear una llamada en un sistema distribuido.

**En empresa:**
- Librería de logging estructurado: `pino` o `winston`.
- Un `requestId` (UUID v4) generado en el middleware de entrada, propagado en todos los logs de esa petición.
- Log de entrada (método, path, IP) + log de salida (status code, duración en ms).
- En producción, logs a un agregador (Datadog, CloudWatch, ELK).

---

### H. Variables de entorno en secretos gestionados · Bajo (en desarrollo, crítico en producción)

**Problema actual:** Las credenciales de DB viven en `.env` en disco. En producción, rotar una contraseña implica redeploy.

**En empresa:**
- Credenciales en un gestor de secretos (AWS Secrets Manager, HashiCorp Vault, Azure Key Vault).
- La aplicación las lee en arranque (o con renovación dinámica), nunca las persiste en fichero.
- Rotación automática de credenciales sin downtime.

---

## Resumen

| # | Hallazgo | Severidad | Estado |
|---|---|---|---|
| 1 | Credenciales hardcodeadas en schema.prisma | Alta | Corregido |
| 2 | `.env` trackeado en git | Alta | Corregido |
| 3 | CORS mal ordenado | Media | Corregido |
| 4 | Logger mal ordenado (auditoría rota) | Media | Corregido |
| 5 | `typeof` no descarta NaN/float en body | Media | Corregido |
| 6 | CORS con origen hardcodeado | Baja | Corregido |
| A | Sin autenticación en ningún endpoint | Crítica | Deuda empresarial |
| B | Sin autorización a nivel de objeto (IDOR) | Crítica | Deuda empresarial |
| C | DTO ausentes (data over-exposure) | Alta | Deuda empresarial |
| D | Múltiples instancias de PrismaClient | Media | Deuda empresarial |
| E | Sin cabeceras HTTP de seguridad (helmet) | Media | Deuda empresarial |
| F | Sin rate limiting | Media | Deuda empresarial |
| G | Logging no estructurado, sin requestId | Media | Deuda empresarial |
| H | Credenciales en fichero en lugar de vault | Baja en dev / Crítica en prod | Deuda empresarial |
