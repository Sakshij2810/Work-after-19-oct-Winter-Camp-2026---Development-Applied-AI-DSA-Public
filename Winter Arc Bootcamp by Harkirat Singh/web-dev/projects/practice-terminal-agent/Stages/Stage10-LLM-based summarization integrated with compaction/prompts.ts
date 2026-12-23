export const prompt12 = `
 create a "Task Management CLI version 2" folder first, and perform all following tasks inside that folder only.
Build a TypeScript Task Management CLI in the current workspace.

Requirements:
- Add, list, update, complete, and delete tasks.
- Support priorities (low, medium, high), categories, and due dates.
- Persist tasks in a JSON file.
- Validate inputs and handle corrupted storage safely.
- Add filtering and sorting.
- Write unit tests and a README.

Use separate files for types, storage, business logic, validation, CLI, and tests.

Inspect the workspace first. Implement incrementally, use tools to create files, run tests and type checks, and fix errors.

Preserve these decisions throughout the task:
- Use stable task IDs.
- Store dates in ISO 8601 format.
- Keep storage separate from business logic.
- Updating a task must preserve unchanged fields.
- Completing a task must not delete it.
- Sorting must not mutate the original collection.
- Never silently overwrite corrupted storage.

This is also a context-compaction stress test.

Continue working until implementation and verification are complete. Let normal work generate conversation history; do not create meaningless tool calls to inflate tokens.

After each actual compaction, ensure the original requirements, implementation decisions, completed work, and outstanding tasks survive.

In your final report, include:
1. Actual number of compaction cycles.
2. Whether requirements survived each cycle.
3. Tests and type-check results.
4. Estimated input tokens for every LLM request.
5. Actual input and completion tokens from Groq usage metadata, wherever available.
6. Estimation error percentage.
7. Main-agent and summarization request token counts separately.

Never fabricate token counts, test results, or compaction cycles. Do not change compaction logic just to pass this test.
`;
export const prompt11 = `
Create a multi-tool-test directory with three independent files: a.txt, b.txt, and c.txt.

Use separate write_file tool calls for all three files in the same assistant response, if supported. Then use bash to list the directory and verify their contents.

Do not combine the files into one tool call.
`;

export const prompt10 = `
   create a Task Manager CLI folder first, and perform all following tasks inside that folder only.
Build a small **Task Manager CLI** in the current directory using TypeScript.

Requirements:
1. Create "tasks.ts", "utils.ts", and "README.md".
2. Support adding, listing, completing, and deleting tasks.
3. Persist tasks in a local JSON file.
4. Validate user input and handle missing or corrupted data safely.
5. Keep the code modular and avoid unnecessary dependencies.
6. Include a few basic tests or a test script.

Workflow:
- First inspect the current directory and available runtime.
- Implement the application.
- Run it and test all four operations.
- Intentionally test invalid input and recover from any errors.
- Review the final files and verify everything works.

Do not stop after creating files. Execute and verify the implementation.
`;
export const prompt8 = `
 create  a new folder named Construction-Website first, and perform all following tasks inside that folder only.
Build a modern, professional, responsive **construction company website**

### Requirements

Create a complete landing page for a fictional construction company named **BuildCraft Constructions**.

The website should include these sections:

1. **Home / Hero**
   - Strong headline and short description
   - Background construction-related image
   - "Get a Quote" and "Our Services" buttons

2. **About Us**
   - Company introduction
   - Experience, projects completed, and client satisfaction statistics

3. **Services**
   - Residential Construction
   - Commercial Construction
   - Renovation & Remodeling
   - Architecture & Planning
   - Each service should have an icon, title, and short description

4. **Why Choose Us**
   - Quality materials
   - Experienced team
   - On-time delivery
   - Transparent pricing

5. **Our Projects**
   - Display 3–4 sample construction projects with images and descriptions

6. **Contact Us**
   - Contact information
   - Contact form with name, email, phone, and message
   - Basic JavaScript form validation and success message

7. **Footer**
   - Company information
   - Quick navigation links
   - Contact details
   - Social media links

### Design Requirements
- Professional construction-industry design.
- Use a combination of dark charcoal, white, and construction orange.
- Modern typography, clean spacing, subtle shadows, and smooth hover effects.
- Fully responsive on desktop, tablet, and mobile.
- Use high-quality construction-related images.
- Add a responsive navigation bar with a working mobile hamburger menu.
- Add smooth scrolling between sections.
- Add a back-to-top button.

### Technical Requirements
- Use only HTML, CSS, and vanilla JavaScript.
- Create exactly these files:
  - index.html
  - style.css
  - script.js
- No frameworks or unnecessary dependencies.
- Keep the code clean, modular, and readable.

### Important Execution Rules
- Create and modify files only inside Construction-Website/.
- Do not modify or delete anything outside that folder.
- Inspect the existing local VS Code codebase before making changes.
- Do not overcomplicate the implementation.
- Ensure all navigation links, buttons, mobile menu, and form validation work.
- Run available checks and fix any errors before finishing.

At the end, report:
- Files created
- Features implemented
- Checks performed
- Any functionality that still needs manual browser testing.
`;
export const prompt9 = `
  create a to-do folder first, and perform all following tasks inside that folder only.
Create a simple, functional, responsive To-Do app. 

IMPORTANT:
- First create a new folder named "To-do".
- You have READ-ONLY access to the existing codebase.
- You may create, edit, and delete files ONLY inside the "To-do" folder.
- Never modify anything outside "To-do".

FEATURES:
- Add, edit, delete, and complete tasks.
- All, Active, and Completed filters.
- Basic task search.
- Save tasks using localStorage.

DESIGN:
- Clean, modern, minimal, responsive UI.

Keep the implementation simple. Do not overthink, overengineer, or spend excessive time reasoning. Use the existing stack where appropriate; otherwise use HTML, CSS, and Vanilla JavaScript.

Test the basic functionality and briefly report the files created and verification results.
`;

export const prompt2 = `
    search for outputs folder in current project, then create a compaction-test folder inside outputs folder, and perform all following tasks inside that compaction-test folder only.
use this compaction-test/ directory to test your context compaction and summarization system.

Perform these steps sequentially:

1. Create 10 separate Markdown files named module-01.md through module-10.md.
2. Each file should describe a different fictional software module, including its purpose, features, inputs, outputs, dependencies, and important design decisions. Keep each file around 50–70 words.
3. Use a separate write_file tool call for every file. Do not combine independent file writes.
4. After creating all files, inspect each file individually using a separate tool call. Do not combine the inspections.
5. Create README.md containing a concise index of all 10 modules.
6. Verify that all 11 files exist and that the README references every module.
7. Report the final verification results.

Important:
- Preserve all module details and design decisions throughout the task.
- Do not skip steps or claim verification without actually performing it.
- Keep tool outputs concise.
- Work only inside compaction-test/.
- Do not modify existing project files.
    `;

export const prompt3 = `Tell me who are you? and what tools access do you have?`;
export const prompt4 = `Please tell me whats written inside README.md file of this project.`;
export const prompt1 = `Can you create a new folder in this project named Groq-Landing-Page create this folder first and perform all actions inside this folder only, and inside create 3 files: 1.html 2.css 3.js , and for now just create your favourite landing page using these files, make sure it looks like actual landing page with navbar, footer, contact, services, about-us sections.`;
