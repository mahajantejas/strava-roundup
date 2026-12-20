import React from "react";
import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const faqs = [
  {
    question: "What is Year in Motion?",
    answer:
      "A free recap of your 2026 in sport, built from your Strava activities, for athletes who don't have a Strava subscription. It isn't made or endorsed by Strava.",
  },
  {
    question: "What do you store?",
    answer:
      "Nothing. There is no account and no database. When you connect, we read your 2026 activities once, revoke our Strava access straight away, and send the data only to your browser tab. Close or refresh the tab and it's gone.",
  },
  {
    question: "What permission do you ask Strava for?",
    answer:
      "Read access to your profile and activities, including private ones, so your private workouts count towards your totals. We never change anything on Strava. You can also check strava.com/settings/apps at any time.",
  },
  {
    question: "Why do I have to connect again after refreshing?",
    answer:
      "Because we've already given your Strava access back. That's the privacy trade-off, and reconnecting is one tap.",
  },
  {
    question: "Who can I contact for support?",
    answer:
      "Send a note to tejas.mahajan07.1@gmail.com with a short description and a screenshot.",
  },
];

export default function Help() {
  return (
    <main className="min-h-screen bg-gray-50">
      <section className="py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto">
          <header className="text-center mb-12">
            <h1 className="text-4xl font-bold text-gray-900 mb-4">Help Center</h1>
            <p className="text-lg text-gray-600">
              Browse common questions or reach out if you need a hand getting started.
            </p>
          </header>

          <div className="grid gap-6 md:grid-cols-2">
            {faqs.map((faq) => (
              <Card key={faq.question} className="border border-gray-200 shadow-sm">
                <CardHeader>
                  <CardTitle className="text-xl text-gray-900">{faq.question}</CardTitle>
                </CardHeader>
                <CardContent className="text-gray-600 leading-relaxed">{faq.answer}</CardContent>
              </Card>
            ))}
          </div>

          <div className="mt-16 text-center">
            <Link to="/" className="text-orange-500 hover:text-orange-600 underline">
              Return to the landing page
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
