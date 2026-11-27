import { AppMarker } from './AppMarker.js';
import { Exam } from './Exam.js';
import { Person } from './Person.js';
import { SkillArea } from './SkillArea.js';
import { StudyPlan } from './StudyPlan.js';
import { StudySession } from './StudySession.js';

export type AppSchema = {
  Person: Person;
  AppMarker: AppMarker;
  Exam: Exam;
  SkillArea: SkillArea;
  StudyPlan: StudyPlan;
  StudySession: StudySession;
};

export const schema = [Person, AppMarker, Exam, SkillArea, StudyPlan, StudySession];
