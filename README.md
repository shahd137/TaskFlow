\# TaskFlow – Multi-Tenant Project Management API



TaskFlow is a RESTful backend API for managing organizations, projects, teams, users, and tasks. It provides secure authentication, role-based access control, and organization-level data isolation.



\## Live Demo



\- \*\*API Base URL:\*\* https://taskflow-qmp5.onrender.com

\- \*\*Swagger API Documentation:\*\* https://taskflow-qmp5.onrender.com/api-docs



\## Technologies Used



\- Node.js

\- Express.js

\- PostgreSQL

\- Prisma ORM

\- Neon PostgreSQL

\- JWT Authentication

\- bcryptjs

\- Swagger / OpenAPI

\- Jest and Supertest

\- Multer for file uploads



\## Features



\### Authentication

\- User registration and login

\- JWT access tokens

\- Refresh token rotation

\- Password recovery and reset

\- Logout and token revocation



\### Role-Based Access Control



TaskFlow supports four roles:



\- SUPER\_ADMIN

\- ORG\_ADMIN

\- MANAGER

\- EMPLOYEE



\### Organization Management

\- Create and manage organizations

\- Organization-level data isolation

\- Manage organization members



\### Project and Team Management

\- Create, update, retrieve, and delete projects

\- Create and manage teams

\- Assign users to teams and projects



\### Task Management

\- Create, update, and delete tasks

\- Assign tasks to users

\- Set priorities and due dates

\- Manage task status

\- Add comments and track activity



\### Additional Features

\- File attachments

\- Search, filtering, sorting, and pagination

\- Email notification service

\- Input validation and centralized error handling

\- Rate limiting

\- API documentation with Swagger



\## Installation and Setup



\### 1. Clone the repository



```bash

git clone https://github.com/shahd137/TaskFlow.git

cd TaskFlow

```



\### 2. Install dependencies



```bash

npm install

```



\### 3. Configure environment variables



Create a `.env` file in the project root:



```env

DATABASE\_URL="your\_neon\_pooled\_database\_url"

DIRECT\_URL="your\_neon\_direct\_database\_url"

JWT\_SECRET="your\_secure\_jwt\_secret"

NODE\_ENV="development"

```



Replace the placeholder values with your own configuration.



\### 4. Generate Prisma Client



```bash

npx prisma generate

```



\### 5. Run database migrations



```bash

npx prisma migrate deploy

```



\### 6. Start the application



Development:



```bash

npm run dev

```



Production:



```bash

npm start

```



The API will run locally at:



`http://localhost:3000`



\## Running Tests



Run the complete test suite:



```bash

npm test

```



The automated tests cover authentication, projects, tasks, and API behavior.



\## API Documentation



Swagger documentation is available at:



https://taskflow-qmp5.onrender.com/api-docs



You can explore the available endpoints, view request and response schemas, authorize requests using a JWT access token, and execute API calls directly through Swagger UI.



\## Deployment



The application is deployed on \*\*Render\*\*, with \*\*Neon PostgreSQL\*\* as its database.



\- Hosting: Render

\- Database: Neon PostgreSQL

\- Repository: GitHub



\## Repository



https://github.com/shahd137/TaskFlow



\---



\*\*TaskFlow\*\* – Secure and organized project management through a RESTful API.

