# E-Learning Platform

A web-based e-learning platform that allows lecturers to create and manage courses while students learn through PDF slides, video lessons, and quizzes.

The platform uses quiz results to control module progression. Lecturers set a passing score for each module, and students must meet that score before the next module becomes available. Students who complete all required modules can earn a course certificate.

## Core Features

### Lecturer Control Panel

- Create, edit, and manage courses.
- Add, edit, reorder, and manage course modules.
- Upload PDF lecture slides.
- Add video lessons using YouTube links or Google Drive links.
- Create quizzes for each module.
- Configure the passing score for each quiz.
- Configure quiz attempts and other quiz rules.
- Monitor student enrolments, progress, quiz scores, and completion.
- Configure certificate details and issue certificates to eligible students.

### Student Control Panel

- View enrolled courses and access course pages.
- Browse course modules and see their completion or locked status.
- View or download PDF slides.
- Watch YouTube and Google Drive video lessons.
- Take module quizzes and view results.
- Retake quizzes when permitted by course settings.
- Unlock the next module after achieving the required passing score.
- Track overall course progress.
- View and download earned certificates.

## Learning Structure

Each course contains an ordered sequence of modules. A module can contain:

1. **Slides** — PDF learning materials.
2. **Video** — a YouTube video or Google Drive video.
3. **Quiz** — an assessment with a lecturer-defined passing score.

A lecturer may configure which learning materials are required before a quiz can be attempted.

## Learning and Unlocking Workflow

```text
Course
  |
  +-- Module 1
  |     |
  |     +-- PDF slides
  |     +-- Video lesson
  |     +-- Quiz
  |            |
  |            +-- Pass --> Unlock Module 2
  |            |
  |            +-- Fail --> Retake (if permitted)
  |
  +-- Module 2
  |     |
  |     +-- PDF slides
  |     +-- Video lesson
  |     +-- Quiz
  |            |
  |            +-- Pass --> Unlock Module 3
  |            |
  |            +-- Fail --> Retake (if permitted)
  |
  +-- Continue until all required modules are completed
                |
                v
        Course completed
                |
                v
       Certificate becomes available
```

## Quiz and Progress Rules

- Each module can have its own passing score.
- Quiz scores are calculated and evaluated by the backend.
- A module is marked as passed only when the student's score meets or exceeds its configured passing score.
- The next module remains locked until the previous required module is passed.
- Failed students may retake a quiz according to the lecturer's settings.
- The backend must enforce module access rules. Hiding a locked module in the frontend is not sufficient.
- Quiz answers and correct answers must not be exposed to students before submission.
- The platform should record quiz attempts, scores, and completion status.

### Example Passing Scores

| Module | Passing Score |
|---|---:|
| Module 1 | 70% |
| Module 2 | 75% |
| Module 3 | 80% |

These are example values. Lecturers can configure the actual passing score for each module.

## Certificate System

A certificate becomes available after a student completes all required modules.

Suggested certificate information:

- Student's full name
- Course title
- Certificate ID
- Completion date
- Lecturer or instructor name
- Institution or organization name

Students can view and download their certificates as PDF files. Certificate eligibility and generation must be validated on the backend.

## User Roles

| Role | Main Permissions |
|---|---|
| Admin | Manage users, roles, courses, and platform settings. |
| Lecturer | Manage assigned courses, modules, slides, videos, quizzes, passing scores, and student progress. |
| Student | Access enrolled courses, study materials, take quizzes, track progress, and download earned certificates. |

## Suggested Technology Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js with React and TypeScript |
| Styling | Tailwind CSS |
| Backend | Next.js Server Actions / Route Handlers |
| Database | MongoDB Atlas |
| Database ODM | Mongoose |
| Authentication | Auth.js or secure session-based authentication |
| PDF display | PDF.js or browser PDF viewer |
| Video | YouTube Embed and Google Drive Embed |
| Certificate generation | Server-side PDF generation |
| Source control | GitHub |
| Hosting and deployment | Vercel |
| File storage | Cloud storage or an object-storage service for uploaded PDFs |

**Deployment flow:** Push code to GitHub → Connect the repository to Vercel → Configure environment variables → Deploy. MongoDB Atlas hosts the application database separately from Vercel.

## Suggested Database Collections

The following MongoDB collections provide a starting point. The final schema can be adjusted during implementation.

| Collection | Purpose |
|---|---|
| `users` | User accounts, profile information, and roles. |
| `courses` | Course title, description, lecturer, and publication status. |
| `enrollments` | Student-course enrolments and overall progress. |
| `modules` | Course modules, ordering, and unlock requirements. |
| `materials` | PDF slide metadata and video links associated with modules. |
| `quizzes` | Quiz configuration, questions, and passing scores. |
| `quizAttempts` | Student answers, scores, attempt number, and result. |
| `moduleProgress` | Per-student module status and completion information. |
| `certificates` | Certificate ID, student, course, and completion details. |

## Important Implementation Notes

- Store uploaded PDF files in a file/object-storage service, not directly in MongoDB. Store their file URLs and metadata in MongoDB.
- Store YouTube and Google Drive video references as URLs or provider identifiers. Validate and normalize links before embedding them.
- Keep database credentials and authentication secrets in environment variables. Never commit them to GitHub.
- Validate user roles and course permissions on the server for every protected operation.
- Enforce quiz scoring and module unlocking on the server to prevent students from bypassing the learning sequence.
- Use MongoDB indexes for frequently queried fields such as user IDs, course IDs, module IDs, and certificate IDs.
- Use a unique certificate ID so certificates can be verified later.

## Environment Variables

Example `.env.local` configuration:

```env
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-url>/<database-name>
AUTH_SECRET=replace-with-a-long-random-secret
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

Add the production values in **Vercel → Project Settings → Environment Variables**. Do not commit `.env.local` or real credentials to GitHub.

## Development Roadmap

### Phase 1 — Foundation
- [ ] Set up the Next.js project with TypeScript.
- [ ] Configure Tailwind CSS.
- [ ] Create a MongoDB Atlas database.
- [ ] Connect the application to MongoDB.
- [ ] Implement authentication and role-based authorization.

### Phase 2 — Lecturer Features
- [ ] Build the lecturer dashboard.
- [ ] Implement course management.
- [ ] Implement module management and ordering.
- [ ] Add PDF slide upload and storage integration.
- [ ] Add YouTube and Google Drive video lessons.
- [ ] Build quiz creation and passing-score settings.

### Phase 3 — Student Features
- [ ] Build the student dashboard.
- [ ] Implement course access and enrolment.
- [ ] Build the course learning page.
- [ ] Add PDF and video viewing.
- [ ] Implement quiz taking and result display.
- [ ] Implement quiz attempt history.

### Phase 4 — Progression and Certificates
- [ ] Implement server-side quiz scoring.
- [ ] Implement module locking and unlocking.
- [ ] Track module and course completion.
- [ ] Generate downloadable PDF certificates.
- [ ] Add certificate verification.

### Phase 5 — Deployment and Testing
- [ ] Push the project to GitHub.
- [ ] Connect the GitHub repository to Vercel.
- [ ] Configure production environment variables.
- [ ] Configure MongoDB Atlas network access securely.
- [ ] Test authentication and role permissions.
- [ ] Test quiz scoring and module unlocking.
- [ ] Test PDF/video access and certificate generation.
- [ ] Deploy and verify the production application.

## Project Goals

- Provide a clear and structured online learning experience.
- Make course content and assessment management easy for lecturers.
- Allow students to learn at their own pace.
- Automate quiz evaluation and module progression.
- Give lecturers visibility into student performance.
- Award certificates when students complete course requirements.

---

**Project Status:** Planning / Development  
**Project Type:** Web-based E-Learning Platform  
**Deployment:** GitHub + Vercel  
**Database:** MongoDB Atlas
