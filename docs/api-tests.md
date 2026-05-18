# Verificación de endpoints — LTI Kanban ATS

Pruebas realizadas contra el servidor local (`http://localhost:3010`) con la base de datos seeded.

---

## Datos de seed relevantes

| Entidad | Datos |
|---|---|
| Posición 1 | Software Engineer (flow: Initial Screening → Technical Interview → Manager Interview) |
| Posición 2 | Data Scientist |
| Candidato 1 | John Doe — Application 1 (posición 1), Application 2 (posición 2) |
| Candidato 2 | Jane Smith — Application 3 (posición 1) |
| Candidato 3 | Carlos García — Application 4 (posición 1) |
| Entrevistas | App 1: score 5 (paso 1) + score 9 (paso 2) · App 3: score 7 · App 2: score 5 |

---

## GET /positions/:id/candidates

### Caso 1 — Posición con 3 candidatos y scores

```
GET http://localhost:3010/positions/1/candidates
```

**Respuesta 200:**
```json
[
  {
    "candidateId": 1,
    "applicationId": 1,
    "fullName": "John Doe",
    "currentInterviewStep": "Technical Interview",
    "averageScore": 8.5
  },
  {
    "candidateId": 2,
    "applicationId": 3,
    "fullName": "Jane Smith",
    "currentInterviewStep": "Technical Interview",
    "averageScore": 7
  },
  {
    "candidateId": 3,
    "applicationId": 4,
    "fullName": "Carlos García",
    "currentInterviewStep": "Initial Screening",
    "averageScore": null
  }
]
```

> `averageScore: null` en Carlos García porque no tiene entrevistas registradas todavía.

---

### Caso 2 — Posición con 1 candidato

```
GET http://localhost:3010/positions/2/candidates
```

**Respuesta 200:**
```json
[
  {
    "candidateId": 1,
    "applicationId": 2,
    "fullName": "John Doe",
    "currentInterviewStep": "Technical Interview",
    "averageScore": 5
  }
]
```

---

### Caso 3 — Posición inexistente

```
GET http://localhost:3010/positions/999/candidates
```

**Respuesta 404:**
```json
{
  "error": "Position not found"
}
```

---

### Caso 4 — ID no numérico

```
GET http://localhost:3010/positions/abc/candidates
```

**Respuesta 400:**
```json
{
  "error": "Invalid position ID format"
}
```

---

## PUT /candidates/:id/stage

### Caso 5 — Mover candidato a la siguiente fase

John Doe (candidato 1, application 1) pasa de "Technical Interview" a "Manager Interview" (step 3).

```
PUT http://localhost:3010/candidates/1/stage
Content-Type: application/json

{
  "applicationId": 1,
  "currentInterviewStep": 3
}
```

**Respuesta 200:**
```json
{
  "message": "Stage updated successfully",
  "data": {
    "id": 1,
    "positionId": 1,
    "candidateId": 1,
    "applicationDate": "2026-05-18T07:30:18.174Z",
    "currentInterviewStep": 3,
    "notes": null,
    "candidate": {
      "firstName": "John",
      "lastName": "Doe"
    },
    "interviewStep": {
      "name": "Manager Interview"
    }
  }
}
```

---

### Caso 6 — Verificación del cambio en el GET

Tras el PUT anterior, la posición 1 refleja a John Doe en "Manager Interview":

```
GET http://localhost:3010/positions/1/candidates
```

**Respuesta 200:**
```json
[
  {
    "candidateId": 2,
    "applicationId": 3,
    "fullName": "Jane Smith",
    "currentInterviewStep": "Technical Interview",
    "averageScore": 4
  },
  {
    "candidateId": 3,
    "applicationId": 4,
    "fullName": "Carlos García",
    "currentInterviewStep": "Initial Screening",
    "averageScore": null
  },
  {
    "candidateId": 1,
    "applicationId": 1,
    "fullName": "John Doe",
    "currentInterviewStep": "Manager Interview",
    "averageScore": 5
  }
]
```

---

### Caso 7 — Application no pertenece al candidato

```
PUT http://localhost:3010/candidates/1/stage
Content-Type: application/json

{
  "applicationId": 99,
  "currentInterviewStep": 2
}
```

**Respuesta 400:**
```json
{
  "error": "Application not found for this candidate"
}
```

---

### Caso 8 — Step no pertenece al flow de la posición

Se intenta asignar un InterviewStep que pertenece a otro InterviewFlow.

```
PUT http://localhost:3010/candidates/1/stage
Content-Type: application/json

{
  "applicationId": 1,
  "currentInterviewStep": 99
}
```

**Respuesta 400:**
```json
{
  "error": "Interview step does not belong to this position's flow"
}
```

---

### Caso 9 — Body con tipos inválidos

```
PUT http://localhost:3010/candidates/1/stage
Content-Type: application/json

{
  "applicationId": "uno",
  "currentInterviewStep": 2
}
```

**Respuesta 400:**
```json
{
  "error": "applicationId and currentInterviewStep must be numbers"
}
```

---

## Resumen

| # | Endpoint | Escenario | HTTP |
|---|---|---|---|
| 1 | GET /positions/1/candidates | 3 candidatos con scores y `null` | 200 |
| 2 | GET /positions/2/candidates | 1 candidato | 200 |
| 3 | GET /positions/999/candidates | Posición inexistente | 404 |
| 4 | GET /positions/abc/candidates | ID no numérico | 400 |
| 5 | PUT /candidates/1/stage | Cambio de fase correcto | 200 |
| 6 | GET /positions/1/candidates | Cambio reflejado en el kanban | 200 |
| 7 | PUT /candidates/1/stage | Application no pertenece al candidato | 400 |
| 8 | PUT /candidates/1/stage | Step fuera del flow | 400 |
| 9 | PUT /candidates/1/stage | Body con tipos inválidos | 400 |
