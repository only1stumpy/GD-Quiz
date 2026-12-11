import {Metadata} from "next";
import QuizClient from "@/components/QuizClient";

export const metadata: Metadata = {
  title: "Choose a Quiz Mode | GDQuiz",
  description:
    "Choose Easy, Normal or Hard to rank 5–10 Geometry Dash demons, customize the level range, or make a challenge to share with friends.",
  alternates: {
    canonical: 'https://www.gdquiz.com/quiz',
  }
}

export default function Quiz(){
  return (
      <QuizClient />
  )
};
