# Build a Personal Fitness, Nutrition and Progress Tracking PWA

Build a complete, polished, mobile-first personal fitness and nutrition tracking app for me. It will be used primarily on my iPhone.

I want a functional application, not just a mockup or prototype.

## 1. Technology and hosting

Use:
- React
- TypeScript
- Vite
- Recharts for charts and graphs
- LocalStorage for persistent data
- A service worker for offline functionality
- A clean, lightweight CSS framework or custom CSS
- Use the device's light/dark mode setting

Requirements:
- Static application with no backend, database, authentication or paid APIs.
- Hosted on GitHub Pages.
- Installable as a Progressive Web App (PWA) on my iPhone.
- Must work offline after the initial load.
- All user data stays in the browser on my device.
- Include JSON export and import so I can back up or transfer my data.
- Make sure the application works correctly when hosted under a GitHub Pages subdirectory.

Do not overcomplicate the architecture.

I also want to be able to run it locally so i can see it running.

## 2. My starting information

Prepopulate the application with these details, but make everything editable in Settings.

- Sex: Male
- Age: 45
- Height: 5'9.5"
- Starting weight: prompt me
- Measurements: prompt me
- Goal: Look leaner and more defined, particularly around my waist and midsection, while preserving muscle.
- Program duration: 5 weeks
- Target weight: Approximately 165 lb
- Available dumbbells: 5–50 lb
- program start date: dec 14
- end date: jan 25

Calculate the number of days remaining automatically.


## 3. Dashboard

The dashboard should give me a quick overview of how I'm doing.

Display:
- Days remaining until vacation.
- Current program week and day.
- Current weight and change from starting weight.
- Most recent waist measurement and change from starting measurement.
- Today's scheduled activities and completion status.
- Today's step count and progress toward my target.
- Today's calories, protein, carbohydrates, fat and sodium.
- Traffic-light nutritional rating for the day.
- Progress toward my daily nutrition targets.

Make it easy to record today's information without navigating through multiple screens.

The dashboard should be the first screen when opening the app.

## 4. Exercise schedule

I want three strength workouts per week:

- Monday: Workout A
- Wednesday: Workout B
- Friday: Workout C


### Monday — Workout A

- Goblet squat: 3 sets x 12 reps
- Dumbbell floor press: 3 x 10
- Romanian deadlift: 3 x 12
- Push-ups: 2 sets
- Plank: 3 x 40 seconds


### Wednesday — Workout B

- One-arm dumbbell rows: 3 x 12
- Dumbbell shoulder press: 3 x 10
- Lateral raises: 3 x 12
- Dumbbell curls: 3 x 12
- Overhead triceps extensions: 3 x 12

### Friday — Workout C

- Reverse lunges: 3 x 10 per leg
- Dumbbell chest press: 3 x 12
- Bent-over dumbbell rows: 3 x 12
- Romanian deadlifts: 3 x 12
- Bicycle crunches: 3 x 20

All exercises, sets and reps must be editable.

For each exercise, allow me to record:
- Weight used.
- Reps completed.
- Sets completed.
- also show what i did last time (so i can know if i need to increase/decrease)
- also have a timer between exercises, 60 seconds of rest


Allow me to see previous workout results so I can track improvements and progressive overload. Have a graph showing progress of "one rep max" calculation, or something, so i can see how its improving.

## 5. Walking and daily activity

Walking is a daily requirement, including strength-training days.

My initial daily target is 5km.

On Monday, Wednesday and Friday, I want to schedule:
- Morning walk before work.
- Evening walk after work.
- Strength workout.

On the other days, I still want to walk every day.

Requirements:
- Allow multiple walking sessions per day.
- Record distance for each session.
- Automatically calculate daily totals.
- Show progress toward the target.
- Do not require a wearable device or external integration.

I want a checklist that makes it easy to mark each activity as completed.

Activity statuses:
- Pending
- Completed
- Missed

An activity should only be marked missed once its scheduled date has passed. Allow me to manually change a status if necessary.

## 6. Measurements and weight tracking

I want to record my weight and waist measurement on Monday, Wednesday and Friday.

Required measurements:
- Weight
- Waist circumference

Optional measurements:
- Chest
- Hips
- Neck
- Left and right arms
- Left and right thighs

Allow all measurements to be entered in either pounds and inches.

For waist measurements, use consistent instructions: measure at belly-button level, standing naturally, abdomen relaxed, tape snug without compressing the skin, after a normal exhale.

Requirements:
- Display a graph of weight over time.
- Display a graph of waist circumference over time.
- Display starting measurements, latest measurements and changes.
- Allow me to view optional body measurements as well.
- Do not invent or interpolate measurements on days I haven't recorded them.
- Allow me to edit or delete an incorrect measurement.

## 7. Nutrition tracking

This is an important part of the app.

I want to track:
- Calories
- Protein
- Carbohydrates
- Fat
- Fibre
- Sugar
- Sodium

### Initial daily nutrition targets

Prepopulate these targets, but make them fully editable:

| Nutrient | Daily target |
|---|---:|
| Calories | 1,950 kcal |
| Protein | 160 g |
| Carbohydrates | 190 g |
| Fat | 63 g |
| Sodium | 2,300 mg |

These are starting targets, not hard-coded limits.

Show daily totals and progress against each target.

### Meal categories

Organize meals into:
- Breakfast
- Morning snack
- Lunch
- Afternoon snack
- Dinner
- Evening snack

Allow multiple entries in each category.

### Meal presets

Prepopulate the following meals and snacks. Nutritional values should be editable, and estimated values should be clearly identified as estimates.

**Breakfast option 1: Greek yogurt bowl**
- 1 cup Greek yogurt
- 1/2 cup Harvest Crunch Light & Crispy Honey Nut granola
- 1/2 cup fresh fruit
- Approximately 2 teaspoons honey

Granola nutrition per 1 cup:
- Calories: 430
- Fat: 12 g
- Carbohydrates: 75 g
- Fibre: 7 g
- Sugar: 27 g
- Protein: 10 g

**Breakfast option 2: Eggs and toast**
- 2 eggs
- 2 pieces of toast
- Peanut butter on toast

**Breakfast option 3: Smoothie and toast**
- Banana
- Berries
- Spinach
- 1/2 scoop protein powder
- Toast with peanut butter

**Morning snack option 1: CLIF Builder bar**
Use these initial values:
- Calories: approximately 280
- Fat: 9 g
- Carbohydrates: 31 g
- Sugar: 18 g
- Protein: 20 g

**Morning snack option 2: Pure Protein bar**
Use these initial values:
- Calories: approximately 180
- Protein: 20 g

Other nutritional values should be editable.

**Lunch: Turkey sandwich**
- White bun
- 1 slice Havarti cheese
- Spinach
- Honey mustard
- 4 slices oven-roasted turkey
- 1/2 cup snap peas
- 1 pepperoni stick

Known nutritional values:

Havarti cheese:
- Calories: 80
- Fat: 7 g
- Carbohydrates: 1 g
- Protein: 5 g
- Sodium: 130 mg

Turkey (4 slices):
- Calories: 60
- Fat: 0.5 g
- Carbohydrates: 1 g
- Protein: 11 g
- Sodium: 440 mg

Snap peas (1/2 cup):
- Protein: 1 g
- Sugar: 3 g
- Carbohydrates: 6 g

Pepperoni stick:
- Calories: 70
- Fat: 5 g
- Sugar: 1 g
- Protein: 4 g
- Sodium: 240 mg

The bun, spinach and honey mustard values can be estimated initially, but must be editable.

**Afternoon snack: Apple and almonds**
- 1 apple
- 1/3 cup almonds

Almonds (1/3 cup):
- Calories: 290
- Fat: 24 g
- Carbohydrates: 13 g
- Sugar: 3 g
- Protein: 10 g
- Sodium: 0 mg

Allow me to easily change the almond serving to 1/4 cup or another quantity.

**Evening snack: Cheerios**
- 2 cups Cheerios
- Approximately 1/2 cup 1% milk

All values should be editable.

### Custom meals and ChatGPT-assisted nutrition entry

I don't want to manually calculate the nutritional values of homemade meals.

My preferred workflow is to describe what I ate to an external LLM and it will estimate the nutritional values, and then I can enter those values into the app.

The app should make this process quick and straightforward and allow me to:

- Enter a meal name.
- Manually enter calories, protein, carbohydrates, fat, fibre, sugar and sodium.
- Save the meal as a reusable preset.

## 8. Automatic nutritional traffic-light ratings

I specifically want every meal and snack to receive an automatic colour-coded nutritional rating.

This should make it immediately obvious whether a meal is a good choice or whether it has nutritional drawbacks.

Use three ratings:

**Green — Good**
- Calories are within the meal's intended range.
- Fat is within the intended range.
- Sodium is within the intended range.
- Protein is adequate.

**Yellow — Caution**
- Protein is below its intended target.
- Calories, fat or sodium are approaching their upper limits.
- There is a nutritional concern worth noticing, but it isn't necessarily excessive.

**Red — High**
- Calories are significantly above the meal's intended range.
- Fat is significantly above the meal's intended range.
- Sodium is significantly above the meal's intended range.
- an additional snack like a donut, cookie, piece of pie, candy

### Important rating requirements

- Evaluate each meal against meal-specific targets, not the entire daily target.
- A dinner should have different calorie and nutrient expectations from a small snack.
- Evaluate calories, protein, fat and sodium independently.
- Sodium must be treated as an important part of the rating system, not overlooked.
- Make thresholds and meal-specific targets editable in Settings.
- Apply ratings to both saved meals and custom meals.
- Recalculate ratings immediately when serving sizes or nutritional values change.
- Display the reason for the rating beside the colour.

Examples:
- Green: "Within targets"
- Yellow: "Low protein"
- Yellow: "Sodium approaching limit"
- Red: "High sodium"
- Red: "High calories"
- Red: "High fat"
- maybe some way to differentiate why it is red (could be salt shaker icon for sodium, pig icon for fat)

If a meal has more than one issue, show all relevant reasons.

Do not label foods inherently unhealthy simply because they contain fat. Ratings should reflect serving size and nutritional targets.

### Daily nutritional rating

In addition to individual meal ratings, show an overall traffic-light rating for the entire day.

This should be based on the combined daily totals for:
- Calories
- Protein
- Fat
- Sodium

Show the reasons for the daily rating as well.

For example:
- Green: "Daily nutrition on target"
- Yellow: "Protein below target"
- Red: "Daily sodium too high"

Make the ratings visually obvious, but not so large or distracting that they overwhelm the interface.

Use accessible colours and text labels so the ratings remain understandable without relying on colour alone.


## 9. Nutrition dashboard and graphs

I want to be able to see how I'm doing nutritionally.

Display:
- i want it to show like every day since started, for each macro. that will allow me to tell if i am consistenly high in calories or sodium, or low in protein etc. So I guess as a table with traffic-light coloured cells?

Make it easy to spot patterns and see whether I am consistently meeting my targets.

## 10. Activity and program completion statistics

I want to see how consistently I'm following the program.

Track:
- Strength workouts completed versus scheduled.
- Walking days completed versus scheduled.
- Daily step targets achieved.
- Overall activity completion rate.
- Missed activities.
- Total workouts completed.
- Total walking sessions completed.

Include:
- A donut or pie chart showing completed versus missed activities.
- Weekly completion percentages.
- An overall program completion percentage.

Do not count future activities as missed.

## 11. Progress and reporting

Create a dedicated Progress section.

Include graphs for:
- Weight over time.
- Waist circumference over time.

Show:
- Starting values.
- Latest values.
- Net changes.
- Targets.
- Program completion statistics.

Use actual recorded data only. Do not fabricate missing data or create misleading trend lines.

Graphs should be easy to read on a mobile screen.

## 12. Settings and customization

Everything important should be editable without changing code.

Include settings for:
- Starting weight.
- Starting waist measurement.
- Other starting measurements.
- Daily calorie target (default is 1950kcal).
- Protein target (default is 160g).
- Carbohydrate target (default is 190g).
- Fat target (default is 63g).
- Sugar target (default is 40g)
- Sodium target (default is 1500mg).
- Daily step target (default is 5km).
- Meal-specific nutritional targets and traffic-light thresholds.


Allow me to reset the program if I want to start over, with a clear confirmation before deleting data.

## 13. Navigation and design

The application should be designed primarily for an iPhone.

Use a clean, modern interface with:
- Large, easy-to-tap controls.
- Minimal typing wherever possible.
- Clear typography.
- Simple charts.
- Fast data entry.
- Good use of screen space.
- No unnecessary animations or clutter.

Use a bottom navigation bar on mobile with these sections:

1. Dashboard
2. Schedule
3. Nutrition
4. Progress
5. Settings

The dashboard should provide the most important information at a glance.

I want to be able to open the app, check off a walk, record my weight, enter a meal and see my nutritional status in just a few taps.

## 14. Data persistence and reliability

Since there is no backend, use LocalStorage to save all information.

Requirements:
- Data must persist when the app is closed and reopened.
- Data must persist when the phone is restarted.
- The PWA must work offline after initial installation/loading.
- Include JSON export and import.
- Validate imported data and handle invalid files gracefully.
- Do not accidentally erase existing data during an update.
- Use sensible defaults for missing values.
- Include a visible reminder that data is stored locally and should be backed up periodically.

## 15. Testing and delivery

Build the complete working application.

Test:
- Adding, editing and deleting meals.
- Saving and reusing meal presets.
- Changing serving sizes.
- Automatic meal traffic-light ratings.
- High-sodium warnings.
- Daily nutritional ratings.
- Recording weight and measurements.
- Editing exercise schedules.
- Recording workouts and walking sessions.
- Daily step totals.
- Completion statistics.
- Graphs and charts.
- Data export and import.
- Offline functionality.
- PWA installation.
- Correct GitHub Pages deployment paths.

Make sure all buttons and controls actually work. Avoid placeholder functionality.

Provide the complete source code.

Prioritize reliability, simplicity and ease of use over unnecessary features. This is a personal tool for one person, not a commercial multi-user application.