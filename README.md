# Insight Classroom

Build a complete full-stack AI-powered web application for monitoring classroom sessions in skill training institutes.

=========================================================

PROJECT OVERVIEW

=========================================================

The system is designed for an Inspecting Officer who monitors multiple skill training institutes using AI-powered classroom image analysis.

The objective is to automatically monitor classroom sessions, analyze trainer presence, student attendance, classroom activities, and classroom objects, then generate an AI-based report and assign a Green, Yellow, or Red flag based on the classroom performance.

The system should look like a modern premium SaaS dashboard rather than a traditional government website.

=========================================================

SYSTEM HIERARCHY

=========================================================

One Inspecting Officer manages two institutes.

Institute 1

Hyderabad Training Institute

Departments

• Computer Science and Engineering Department

• Civil Department

Each department contains one classroom.

---------------------------------------------------------

Institute 2

Delhi Training Institute

Departments

• Computer Science and Engineering Department

• Electronics Department

Each department contains one classroom.

=========================================================

USER ROLES

=========================================================

There should be only three login roles.

1. Inspecting Officer

Highest authority of the system.

Responsibilities

• View all institutes

• View all departments

• Monitor all classrooms

• View AI reports

• Compare institute performance

• View Green, Yellow and Red flagged classrooms

• Generate reports

• View attendance trends

• View trainer performance

• View analytics dashboard

---------------------------------------------------------

2. Institute Head

Each institute has one Institute Head.

Institute Heads should only access their own institute.

Responsibilities

• View departments

• View classroom reports

• Monitor trainers

• View attendance

• View AI analysis

• Receive notifications for Yellow or Red flag classrooms

---------------------------------------------------------

3. Trainer

Each classroom has one trainer.

Responsibilities

• Login

• Start classroom session

• End classroom session

• View session timer

• Submit session topic after class

• View generated report

=========================================================

CLASSROOM WORKFLOW

=========================================================

Each classroom runs one session per day.

Session Timing

9:00 AM to 11:00 AM

When the trainer clicks "Start Session"

The camera automatically starts capturing classroom images.

Capture one image every 10 minutes.

Total images captured

13

Images should automatically be uploaded to the backend and stored.

After 11:00 AM

Trainer clicks

End Session

Trainer enters

• Session Topic

• Optional Remarks

Then clicks

Submit Session

=========================================================

AI MODULE

=========================================================

Use only the following technologies.

AI Model

YOLOv8

Image Processing

OpenCV

YOLOv8 should detect

• Trainer

• Students

• Chairs

• Desks

• Whiteboard

• Computers

• Projector (if present)

• Other classroom objects

The AI should analyze every captured image.

Do NOT use unnecessary AI models.

=========================================================

REPORT GENERATION

=========================================================

After analyzing all 13 images, generate one classroom report.

The report should include

Institute Name

Department

Date

Session Time

Trainer Presence Percentage

Average Student Attendance

Maximum Attendance

Minimum Attendance

Objects Detected

Overall Classroom Activity Summary

Overall Performance Score

Final Flag

AI Remarks

=========================================================

FLAG CALCULATION

=========================================================

Use Python rule-based logic.

Evaluate using

• Trainer Presence

• Student Attendance

• Classroom Objects Present

• Overall Classroom Activity

• Session Continuity

Green

85–100

Yellow

60–84

Red

Below 60

Every flag must include a reason.

Example

Green

Trainer present throughout session

Stable attendance

Required classroom objects detected

---------------------------------------------------------

Yellow

Attendance fluctuated

Trainer absent during some captures

---------------------------------------------------------

Red

Trainer absent

Very low attendance

Poor classroom activity

=========================================================

DATABASE

=========================================================

Use Supabase.

Use

Supabase Authentication

Supabase PostgreSQL Database

Supabase Storage

Store

Users

Institutes

Departments

Classrooms

Classroom Sessions

Captured Images

AI Analysis Results

Reports

Flags

Session History

Image URLs

Store images inside Supabase Storage.

Store only image URLs inside the database.

=========================================================

BACKEND

=========================================================

Use

Python Flask

Responsibilities

Authentication

Receive captured images

Store images

Call YOLOv8 model

Run AI analysis

Generate reports

Calculate classroom score

Assign Green, Yellow and Red flags

Store results inside Supabase

Expose REST APIs

=========================================================

FRONTEND

=========================================================

Use

React.js

Tailwind CSS

React Router

Lucide React Icons

Chart.js

Create a modern responsive interface.

=========================================================

THEME

=========================================================

Design Style

Premium SaaS Dashboard

AI Analytics Dashboard

Government Monitoring Portal

Modern

Minimal

Professional

Clean

Elegant

=========================================================

COLOR PALETTE

=========================================================

Sidebar

Deep Navy

#0F172A

Primary

Royal Blue

#3B82F6

Accent

Indigo

#6366F1

Background

#F4F7FB

Cards

White

Success

#22C55E

Warning

#F59E0B

Danger

#EF4444

Text

#1E293B

Secondary Text

#64748B

Use soft blue gradients throughout the interface.

=========================================================

TYPOGRAPHY

=========================================================

Headings

Poppins

Body

Inter

=========================================================

UI DESIGN

=========================================================

Premium dashboard inspired by

Vercel

Stripe

Supabase

Linear

Microsoft Azure Portal

GitHub Dashboard

Use

Rounded cards

Soft shadows

Glassmorphism-inspired panels

Smooth hover animations

Micro interactions

Responsive layout

Professional spacing

Sticky sidebar

Sticky top navigation

=========================================================

LOGIN PAGE

=========================================================

One common login page.

Role selector

• Inspecting Officer

• Institute Head

• Trainer

Modern illustration on the left.

Professional login form on the right.

=========================================================

INSPECTING OFFICER DASHBOARD

=========================================================

Dashboard Cards

Total Institutes

Total Departments

Total Classrooms

Today's Sessions

Images Captured

Reports Generated

Green Flags

Yellow Flags

Red Flags

Display institute cards.

Hyderabad Training Institute

Delhi Training Institute

Each card should display

Performance Score

Departments

Today's Sessions

Overall Flag

View Dashboard button

Charts

Attendance Trend

Institute Performance

Flag Distribution

Performance Comparison

=========================================================

INSTITUTE HEAD DASHBOARD

=========================================================

Display

Departments

Trainer List

Today's Sessions

Attendance

Reports

AI Analysis

Performance

Notifications

Yellow and Red alerts

=========================================================

TRAINER DASHBOARD

=========================================================

Buttons

Start Session

End Session

Session Timer

Images Captured

Example

Image

5 / 13

After session

Enter

Session Topic

Remarks

Submit

Then display

Generated Report

=========================================================

LIVE CLASSROOM PAGE

=========================================================

Show

Live Session Status

Image Capture Timeline

Captured Images

AI Detection Results

Attendance Count

Trainer Presence

Objects Detected

Current Session Status

=========================================================

REPORT PAGE

=========================================================

Professional report layout.

Include

Attendance Graph

Trainer Presence Graph

Objects Detected

AI Observations

Overall Performance Score

Final Flag

Reasons

=========================================================

ANALYTICS

=========================================================

Charts

Attendance Trend

Institute Comparison

Department Comparison

Flag Distribution

Weekly Performance

Progress Bars

=========================================================

NOTIFICATIONS

=========================================================

Display notifications for

Yellow Flag

Red Flag

Report Generated

Session Completed

=========================================================

ANIMATIONS

=========================================================

Use subtle animations only.

Fade In

Card Hover

Smooth Page Transitions

Animated Progress Bars

Loading Skeleton

Toast Notifications

=========================================================

RESPONSIVE DESIGN

=========================================================

Fully responsive.

Desktop

Laptop

Tablet

=========================================================

OVERALL OBJECTIVE

=========================================================

Create a premium AI-powered classroom monitoring platform that automatically captures classroom images every 10 minutes during a two-hour session, analyzes the images using YOLOv8 and OpenCV, generates intelligent classroom reports, calculates classroom performance using rule-based logic, assigns Green, Yellow, or Red flags, and provides beautiful dashboards for the Inspecting Officer, Institute Heads, and Trainers. The application should feel like a modern enterprise SaaS product with elegant UI/UX, clean architecture, and professional analytics.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/4b1891da-fd19-48e3-8e00-c8357eaaef7b).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
