# Taskflow Extended

Extended Task Manager built with HTML, CSS and JavaScript, using Supabase (PostgreSQL) and its REST API. Hosted on GitHub Pages.

- **Student ID:** 73405
- **Student Name:** Adel Hussein
- **Live app:** https://vistula-team-project-73405.github.io/vistula-task-manager-extended/
- **Repository:** https://github.com/vistula-team-project-73405/vistula-task-manager-extended
- **Statistics page:** https://vistula-team-project-73405.github.io/vistula-task-manager-extended/statistics.html
- **Application information:** https://vistula-team-project-73405.github.io/vistula-task-manager-extended/info.json

## Database structure

The application uses two PostgreSQL tables:

- **categories:** `id` (primary key), `name` (required and unique).
- **tasks:** `id` (primary key), `title` (required), `description` (optional), `completed` (boolean, default `false`), and `category_id` (foreign key).

The relationship is one-to-many: one category can contain many tasks, while each task belongs to one category. The foreign key `tasks.category_id` references `categories.id`.

Run the SQL statements in `database.sql` in the separate demonstration Supabase project. Ensure the `public` schema is exposed through the Data API. The browser application uses a Supabase publishable key and demonstration-only RLS policies for the `anon` role. Do not put a secret key, service-role key, or database password in `config.json`.

## Example REST API requests

Replace `<PROJECT_REF>` with the project reference and `<CATEGORY_ID>` with an actual ID from the `categories` table.

```http
GET https://<PROJECT_REF>.supabase.co/rest/v1/categories?select=*
POST https://<PROJECT_REF>.supabase.co/rest/v1/categories
GET https://<PROJECT_REF>.supabase.co/rest/v1/tasks?select=*,categories(name)
GET https://<PROJECT_REF>.supabase.co/rest/v1/tasks?category_id=eq.<CATEGORY_ID>
GET https://<PROJECT_REF>.supabase.co/rest/v1/tasks?completed=eq.false
PATCH https://<PROJECT_REF>.supabase.co/rest/v1/tasks?id=eq.<TASK_ID>
```

All requests must include the `apikey` header with the project's publishable key. POST and PATCH requests must also include `Content-Type: application/json` and a JSON request body.

## Application features

- Create, display, edit, complete/incomplete, and delete tasks.
- Create and display categories.
- Assign a category to each task and change it when editing.
- Display category names with tasks.
- Filter tasks by category and completion status; both filters can be combined.
- Search tasks by title, description, and category name.

## Team collaboration — Pull Requests

- **Statistics page contributed by my partner (merged PR to this repository):** To be added after the partner's PR is merged.
- **Equivalent statistics page contributed by me (merged PR to my partner's repository):** To be added after my PR is merged.

The `statistics.html` page must be contributed by my partner through a Pull Request, reviewed, and merged before this section is finalized.
