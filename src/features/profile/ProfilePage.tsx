import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { CurrentUser } from "@/types/auth";
import type { ProfileInput } from "@/types/profile";
import { Button, Card, Field, Icon, Problem, SelectField } from "@/components";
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

interface ProfilePageProps {
  user: CurrentUser;
  mode?: "onboarding" | "edit";
  onSignOut?: () => void;
  signingOut?: boolean;
}

export function ProfilePage({
  user,
  mode = "onboarding",
  onSignOut,
  signingOut = false,
}: ProfilePageProps) {
  const queryClient = useQueryClient();
  const cachedSnapshot = queryClient.getQueryData<ProfileInput>(
    queryKeys.profileSnapshot(user.id),
  );

  const isEdit = mode === "edit";

  const initialName = user.name ?? cachedSnapshot?.name ?? "";
  const initialAge =
    user.age != null
      ? String(user.age)
      : cachedSnapshot?.age != null
        ? String(cachedSnapshot.age)
        : "";
  const initialGender = user.gender ?? cachedSnapshot?.gender ?? "";
  const initialProfession = user.profession ?? cachedSnapshot?.profession ?? "";
  const initialInterestsList = user.interests ?? cachedSnapshot?.interests ?? [];

  const missingDetailsOnReload =
    isEdit &&
    !initialAge &&
    !initialGender &&
    !initialProfession &&
    initialInterestsList.length === 0;

  const [name, setName] = useState(initialName);
  const [age, setAge] = useState(initialAge);
  const [gender, setGender] = useState(initialGender);
  const [profession, setProfession] = useState(initialProfession);
  const [interestsRaw, setInterestsRaw] = useState(
    initialInterestsList.join(", "),
  );
  const [feedback, setFeedback] = useState("");
  const [savedNotice, setSavedNotice] = useState(false);

  const parsedInterests = parseInterests(interestsRaw);

  const saveMutation = useMutation({
    mutationFn: async (values: ProfileInput) => {
      await saveUserProfile(values);
      queryClient.setQueryData<ProfileInput>(
        queryKeys.profileSnapshot(user.id),
        values,
      );
      const confirmed = await fetchCurrentUser();
      queryClient.setQueryData(queryKeys.currentUser, confirmed);
      // Profile interest updates affect backend relevance ranking across all flights.
      queryClient.removeQueries({
        queryKey: queryKeys.travellersRoot(user.id),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.travellersRoot(user.id),
      });
      if (confirmed && !confirmed.profileCompleted) {
        setFeedback(`Still needed: ${confirmed.missingFields.join(", ")}`);
        return;
      }
      if (isEdit) {
        setSavedNotice(true);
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
      setSavedNotice(false);
      setFeedback(interestsError);
      return;
    }

    setFeedback("");
    setSavedNotice(false);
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
            {isEdit ? "Account · Profile" : "Step 1 of 1 · Profile"}
          </span>
          <h1 className="travel-hero__title">
            {isEdit ? "Your profile" : "Complete your profile"}
          </h1>
          <p className="section-subtitle" style={{ maxWidth: "54ch" }}>
            {isEdit
              ? "Update the details available to eligible verified people on the same flight when you opt in to visibility."
              : "A few brief details help people on the same flight recognize shared interests when you opt in to visibility."}
          </p>
        </div>

        <div className="onboarding-layout">
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            {missingDetailsOnReload && (
              <div className="alert alert--info" role="status">
                <Icon name="info" size={17} />
                <span>
                  Your account currently returns only your name on refresh. Re-enter
                  your remaining details below to update your saved profile.
                </span>
              </div>
            )}

            <Card paddedLarge>
              <form className="onboarding-form" onSubmit={handleSubmit}>
                <Field
                  label="Name"
                  name="name"
                  icon="user"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setSavedNotice(false);
                  }}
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
                    onChange={(e) => {
                      setAge(e.target.value);
                      setSavedNotice(false);
                    }}
                    placeholder="28"
                    hint="Must be 18 or older"
                    required
                  />

                  <SelectField
                    label="Gender"
                    name="gender"
                    value={gender}
                    onChange={(e) => {
                      setGender(e.target.value);
                      setSavedNotice(false);
                    }}
                    required
                  >
                    <option value="" disabled>
                      Select gender
                    </option>
                    {gender &&
                      !GENDER_SUGGESTIONS.includes(
                        gender as (typeof GENDER_SUGGESTIONS)[number],
                      ) && <option value={gender}>{gender}</option>}
                    {GENDER_SUGGESTIONS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </SelectField>
                </div>

                <Field
                  label="Occupation"
                  name="profession"
                  icon="briefcase"
                  value={profession}
                  onChange={(e) => {
                    setProfession(e.target.value);
                    setSavedNotice(false);
                  }}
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
                    onChange={(e) => {
                      setInterestsRaw(e.target.value);
                      setSavedNotice(false);
                    }}
                    placeholder="Coffee, Travel, Reading"
                    hint="Enter 1–20 interests, up to 50 characters each"
                    required
                  />

                  <div
                    className="quick-picks"
                    role="group"
                    aria-label="Suggested topics"
                  >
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
                              ? "chip chip--selected-soft"
                              : "chip"
                          }
                          onClick={() => {
                            setInterestsRaw((prev) =>
                              appendInterest(prev, suggestion),
                            );
                            setSavedNotice(false);
                          }}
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
                {savedNotice && (
                  <div className="alert alert--success" role="status">
                    <Icon name="check" size={17} />
                    <span>Profile updated.</span>
                  </div>
                )}

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  fullWidth
                  loading={saveMutation.isPending}
                >
                  {!saveMutation.isPending && <Icon name="check" size={17} />}
                  <span>
                    {saveMutation.isPending
                      ? "Saving…"
                      : isEdit
                        ? "Save changes"
                        : "Save profile"}
                  </span>
                </Button>
              </form>
            </Card>

            {isEdit && onSignOut && (
              <Card>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 16,
                    flexWrap: "wrap",
                  }}
                >
                  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    <h2 style={{ fontSize: "var(--text-lg)" }}>Account session</h2>
                    <p style={{ fontSize: "var(--text-xs)", color: "var(--ink-muted)" }}>
                      Sign out of Window or Aisle on this device.
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={signingOut}
                    onClick={onSignOut}
                  >
                    {!signingOut && <Icon name="logout" size={14} />}
                    <span>Sign out</span>
                  </Button>
                </div>
              </Card>
            )}
          </div>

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
