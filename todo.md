Part 1 — Creative Strategy
Your system should take the marketing brief and generate at least three different creative
advertising angles.
For example, the output may contain:
{
"angles": [
{
"name": "...",
"target_emotion": "...",
"hook": "...",
"concept": "...",
"cta": "..."
}
]
}

The system should then select one concept to move forward with.
We want to understand:
● why the angle was selected;
● what audience insight it is based on;
● why it may perform well as a social advertisement.
Do not overcomplicate this section.
Good creative judgment matters more than long explanations.

Part 2 — Storyboard & Prompt Generation
Turn the selected concept into a short storyboard.
The final advertisement should be:
● 10–15 seconds
● 9:16 vertical
● suitable for Instagram Reels / TikTok

● photorealistic
● visually coherent
● understandable without a long explanation
● built around a strong first 2–3 seconds
The storyboard should include individual scenes/shots.
For example:
{
"scenes": [
{
"duration": 3,
"description": "...",
"camera": "...",
"video_prompt": "..."
}
]
}

The system should generate appropriate prompts for the selected video model.

Part 3 — AI Video Generation
Generate a real final video advertisement based on the concept.
You may use any modern video generation platform you believe produces the strongest result,
including tools such as:
● Kling
● Higgsfield
● Veo
● Runway
● or another provider
Use your own judgment.
We are intentionally not prescribing the provider.
The final video matters.

We will evaluate the actual creative output, not only the software pipeline.
The result should feel like a real social-media advertisement rather than unrelated AI clips
assembled together.

Part 4 — Software Pipeline
Build a small working implementation around the process.
A possible architecture might look like:
Marketing Brief
↓
Creative Planner
↓
Concept Selection
↓
Storyboard Generator
↓
Prompt Builder
↓
Video Provider
↓
Evaluation
↓
Final Result

You may use:
● Python
● TypeScript / Node.js
● or a combination
We are not prescribing a framework.
Choose what you believe is appropriate.

Video Provider Architecture

The video-generation implementation should not be tightly coupled to the rest of the application.
For example:
VideoProvider
generate()
getStatus()
getResult()

The intention is that another video provider could later be added without rewriting the entire
workflow.
Only one provider implementation is required.
If the video platform you choose does not provide practical API access within the challenge
timeframe, you may:
1. generate the final video manually through the platform;
2. implement the provider layer using a mock or adapter;
3. explain how you would connect the real API in production.
Do not waste the majority of the challenge fighting an external API.

Part 5 — Job Lifecycle & Reliability
Treat video generation like a real asynchronous AI workload.
For example:
CREATED
↓
PLANNING
↓
GENERATING
↓
EVALUATING
↓
FINALIZED

The exact implementation is your decision.

At minimum, think about:
● current job state;
● failed generations;
● useful error handling;
● retries;
● incomplete jobs.
A failed generation should not simply crash the entire application without useful information.
We are looking for practical engineering judgment rather than enterprise-level infrastructure.

Part 6 — Video QA
Do not automatically assume that a generated asset is good.
Add a lightweight validation/evaluation stage.
Technical QA
At minimum validate:
● video exists;
● video is playable;
● duration;
● resolution;
● aspect ratio.
Using tools such as ffmpeg / ffprobe is completely acceptable.
Example:
{
"technical": {
"duration": 12.8,
"resolution": "1080x1920",
"aspect_ratio": "9:16",
"valid": true
}
}

Creative QA
We would also like to see your approach to evaluating the actual advertisement.
You may extract frames and use a vision-capable model, or design another lightweight
evaluation approach.
Possible evaluation dimensions:
{
"creative": {
"realism": 8,
"visual_consistency": 8,
"brief_adherence": 9,
"hook_strength": 7,
"advertising_quality": 8
}
}

You do not need to build a sophisticated evaluation platform.
Show us how you think about validating generative output.

Part 7 — Interface
Provide a simple way for us to run or inspect the system.
You may build either:
Option A — Minimal UI
A basic interface where we can:
● view/edit the brief;
● start the workflow;
● view current status;
● inspect the strategy/storyboard;
● see the final result.

OR
Option B — CLI / API
A clean CLI or API that exposes the same workflow.
A polished frontend is not required.
Do not spend significant time on UI unless you believe it demonstrates something important.

Repository
Please create a new GitHub repository for your submission.
The repository may be private.
If private, please give our GitHub accounts access when you submit the challenge.
Organize the project however you believe is appropriate.
We deliberately do not provide a starter repository because part of the exercise is seeing how
you structure a project from scratch.

Required Deliverables
At the end of the challenge, please send us:
1. GitHub Repository
A link to the complete source code.
The project should contain clear instructions for running it locally.

2. Final Video Advertisement
Send us the actual final video.

Do not submit only prompts, screenshots or a storyboard.
We want to watch the final generated advertisement.
Preferred format:
MP4
Target:
● 9:16
● 10–15 seconds
● social-media ready
You may:
● include the video in the repository;
● provide a downloadable Drive link;
● or provide another accessible link.

3. README
Your README should briefly explain:
● architecture;
● setup;
● how to run the project;
● AI/video providers used;
● important technical decisions;
● major trade-offs;
● what you intentionally did not implement;
● what you would improve with another day.
Keep this concise.

4. AI_USAGE.md
AI coding tools are allowed and encouraged.
You may use:
● Claude Code

● Codex
● Cursor
● ChatGPT
● Copilot
● or other AI development tools.
There is no penalty for using AI heavily.
However, include an AI_USAGE.md explaining:
● which tools you used;
● what you used them for;
● approximately which parts were AI-generated;
● one AI-generated decision or implementation you changed/rejected;
● one problem introduced by AI that you detected or corrected.
We are evaluating your ability to supervise AI-generated engineering, not your ability to avoid
AI.

5. Tests
Include a small number of meaningful tests.
We prefer:
3 useful tests
over:
20 superficial tests.
Choose what you believe represents the highest-risk parts of your implementation.