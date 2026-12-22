import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { CurrentUser } from "@/types/auth";
import type { ProfileInput } from "@/types/profile";
import { Button, Card, Field, Icon, Problem } from "@/components";
import { fetchCurrentUser } from "@/features/auth/api";
import { queryKeys } from "@/lib/query-client";
import { saveUserProfile } from "./api";
import { ProfilePreviewCard } from "./ProfilePreviewCard";
import {
  GENDER_SUGGESTIONS,
  SUGGESTED_INTERESTS,
  appendInterest,
  parseInterests,
  validateInterests,
} from "./validation";

export function ProfilePage({ user }: { user: CurrentUser }) {
  const queryClient = useQueryClient();

  const [name, setName] = useState(user.name ?? "");
  const [age, setAge] = useState("");
  const [gender, setGender] = useState("");
  const [profession, setProfession] = useState("");
  const [interestsRaw, setInterestsRaw] = useState("");
  const [feedback, setFeedback] = useState("");

  const parsedInterests = parseInterests(interestsRaw);

  const saveMutation = useMutation({
    mutationFn: async (values: ProfileInput) => {
      await saveUserProfile(values);
      const confirmed = await fetchCurrentUser();
      queryClient.setQueryData(queryKeys.currentUser, confirmed);
      if (confirmed && !confirmed.profileCompleted) {
        setFeedback(`Still needed: ${confirmed.missingFields.join(", ")}`);
      }
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saveMutation.isPending) return;

    const formData = new FormData(event.currentTarget);
    const read = (key: string) => String(formData.get(key) ?? "").trim();
    const submittedInterests = parseInterests(read("interests"));
    const interestsError = validateInterests(submittedInterests);

    if (interestsError) {
      setFeedback(interestsError);
      return;
    }

    setFeedback("");
    saveMutation.mutate({
      name: read("name"),
      age: Number(read("age")),
      gender: read("gender"),
      profession: read("profession"),
      interests: submittedInterests,
    });
  }

  return (
    <section className="page-section page-section--tight">
      <div className="container">
        <div className="travel-hero">
          <span className="eyebrow">
            <span className="eyebrow__dot" aria-hidden="true" />
            Step 1 of 1 · Boarding profile
          </span>
          <h1 className="travel-hero__title">Complete your profile</h1>
          <p className="section-subtitle" style={{ maxWidth: "56ch" }}>
            A few quick details help fellow travellers recognize shared interests
            before you reach the gate.
          </p>
        </div>

        <div className="onboarding-layout">
          <Card paddedLarge>
            <form className="onboarding-form" onSubmit={handleSubmit}>
              <Field
                label="Name"
                name="name"
                icon="user"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
                placeholder="Your full name"
                required
                pattern=".*\S.*"
                maxLength={100}
              />

              <div className="form-row-2">
                <Field
                  label="Age"
                  name="age"
                  type="number"
                  min={18}
                  max={120}
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder="28"
                  hint="Must be 18 or older"
                  required
                />

                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <Field
                    label="Gender"
                    name="gender"
                    list="gender-options"
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    placeholder="Select or type"
                    required
                    pattern=".*\S.*"
                    maxLength={50}
                  />
                  <datalist id="gender-options">
                    {GENDER_SUGGESTIONS.map((option) => (
                      <option key={option} value={option} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="quick-picks" aria-label="Quick gender choices">
                {GENDER_SUGGESTIONS.map((option) => (
                  <button
                    key={option}
                    type="button"
                    className={
                      gender === option
                        ? "chip chip--subtle chip--selected-soft"
                        : "chip chip--subtle"
                    }
                    onClick={() => setGender(option)}
                  >
                    {option}
                  </button>
                ))}
              </div>

              <Field
                label="Occupation"
                name="profession"
                icon="briefcase"
                value={profession}
                onChange={(e) => setProfession(e.target.value)}
                placeholder="Product designer, Engineer, Architect…"
                required
                pattern=".*\S.*"
                maxLength={100}
              />

              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <Field
                  label="Interests (separate with commas)"
                  name="interests"
                  icon="sparkle"
                  value={interestsRaw}
                  onChange={(e) => setInterestsRaw(e.target.value)}
                  placeholder="Coffee, Travel, Reading"
                  hint="Enter 1–20 interests, up to 50 characters each"
                  required
                />

                <div className="quick-picks" aria-label="Suggested interests">
                  {SUGGESTED_INTERESTS.map((suggestion) => {
                    const selected = parsedInterests.some(
                      (item) => item.toLowerCase() === suggestion.toLowerCase(),
                    );
                    return (
                      <button
                        key={suggestion}
                        type="button"
                        className={
                          selected
                            ? "chip chip--subtle chip--selected-soft"
                            : "chip chip--subtle"
                        }
                        onClick={() =>
                          setInterestsRaw((prev) => appendInterest(prev, suggestion))
                        }
                      >
                        {selected ? "✓ " : "+ "}
                        {suggestion}
                      </button>
                    );
                  })}
                </div>
              </div>

              {feedback && <Problem message={feedback} />}
              {saveMutation.error && <Problem error={saveMutation.error} />}

              <Button
                type="submit"
                variant="primary"
                size="lg"
                fullWidth
                loading={saveMutation.isPending}
              >
                {!saveMutation.isPending && <Icon name="check" size={17} />}
                <span>{saveMutation.isPending ? "Saving…" : "Save profile"}</span>
              </Button>
            </form>
          </Card>

          <ProfilePreviewCard
            name={name}
            age={age}
            gender={gender}
            profession={profession}
            interests={parsedInterests}
          />
        </div>
      </div>
    </section>
  );
}
