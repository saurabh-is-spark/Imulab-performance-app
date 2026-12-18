import type { ReactNode } from "react";
import { useRouter } from "expo-router";
import { Linking, Platform, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { AnimatedEntrance } from "../../components/AnimatedEntrance";
import { Card } from "../../components/Card";
import { ScreenScaffold } from "../../components/ScreenScaffold";
import { IMULAB_PULSE_NAME } from "../../lib/imulabPulse";
import { PRIVACY_POLICY_URL, SUPPORT_EMAIL } from "../../lib/support";
import { theme } from "../../lib/theme";

const POLICY_VERSION = "March 2025";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card style={styles.card}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </Card>
  );
}

function P({ children }: { children: ReactNode }) {
  return <Text style={styles.body}>{children}</Text>;
}

export default function PrivacyPolicyScreen() {
  const router = useRouter();

  async function openWebsiteMirror() {
    try {
      const supported = await Linking.canOpenURL(PRIVACY_POLICY_URL);
      if (supported) await Linking.openURL(PRIVACY_POLICY_URL);
    } catch {
      /* ignore */
    }
  }

  return (
    <ScreenScaffold scroll contentContainerStyle={styles.content}>
      <AnimatedEntrance>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()} activeOpacity={0.85}>
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>IMULAB Privacy Policy</Text>
        <Text style={styles.subtitle}>
          How we collect, use, and protect personal data, including health data, in the IMULAB app and
          practitioner workflows. Aligned with UK GDPR / EU GDPR principles.
        </Text>
        <Text style={styles.meta}>Version: {POLICY_VERSION}</Text>
      </AnimatedEntrance>

      <AnimatedEntrance delay={36}>
        <Section title="1. Who we are">
          <P>
            IMULAB provides digital tools for blood-test and wellness insights, supplement and care-plan
            workflows, and collaboration between members and approved practitioners (coaches, clinics, gyms,
            and similar partners).
          </P>
          <P>
            For data-protection purposes, the controller is IMULAB. Contact:{" "}
            <Text style={styles.emphasis}>{SUPPORT_EMAIL}</Text> for privacy requests, questions, or complaints
            about how we use your information.
          </P>
        </Section>
      </AnimatedEntrance>

      <AnimatedEntrance delay={56}>
        <Section title="2. Who this policy covers">
          <P>
            <Text style={styles.emphasis}>Members (clients):</Text> individuals who use the app to view results,
            manage consent, receive plans, and purchase related products or tests.
          </P>
          <P>
            <Text style={styles.emphasis}>Partners (practitioners):</Text> professionals or organisations with a
            partner account who support members, subject to the member’s consent and the scope of data sharing
            the member has agreed to.
          </P>
          <P>
            <Text style={styles.emphasis}>Administrators:</Text> authorised IMULAB staff using restricted admin
            tools where applicable.
          </P>
        </Section>
      </AnimatedEntrance>

      <AnimatedEntrance delay={76}>
        <Section title="3. Personal data we process">
          <P>• Identity and account: name, email, role, invite or referral codes, linked relationships.</P>
          <P>
            • Health and wellness data: blood-test panels, biomarker values, interpretations shown in the app,
            and related timestamps. This may include <Text style={styles.emphasis}>special category</Text> data
            under GDPR Article 9.
          </P>
          <P>
            • Consent and sharing: records of what each member has agreed to share with a linked partner
            (including scope such as full panel, selected systems or markers, or linked-only access without lab
            markers until the member widens consent).
          </P>
          <P>
            • Care plans and commerce: supplement stacks, programme notes (e.g. training or nutrition copy),
            orders, commissions, and audit events needed for accountability and support.
          </P>
          <P>
            • Technical data: device/app identifiers, logs, and security metadata as required to run the service
            securely.
          </P>
          <P>
            • Wearables (where enabled): activity or health metrics you choose to connect, subject to separate
            provider terms and your in-app permissions.
          </P>
        </Section>
      </AnimatedEntrance>

      <AnimatedEntrance delay={96}>
        <Section title="4. Lawful bases">
          <P>
            We rely on <Text style={styles.emphasis}>contract</Text> (providing the service you signed up for),{" "}
            <Text style={styles.emphasis}>consent</Text> where required, especially for special category health
            data and for sharing results with a partner, and{" "}
            <Text style={styles.emphasis}>legitimate interests</Text> where appropriate (e.g. fraud prevention,
            product improvement, and security), balanced against your rights.
          </P>
          <P>You may withdraw consent or adjust sharing scope where the app allows, without affecting past processing.</P>
        </Section>
      </AnimatedEntrance>

      <AnimatedEntrance delay={116}>
        <Section title="5. Partners: access, confidentiality, and scope">
          <P>
            When a member links you as their practitioner, you may receive access only to the data and features
            the member’s consent and sharing settings allow. Some relationships (for example gym or wellness
            partners) may default to a linked plan without access to lab markers until the member chooses to
            share more.
          </P>
          <P>
            You must use member information only for legitimate support of that member, keep it confidential,
            comply with your own professional and legal duties, and not attempt to re-identify or misuse data
            obtained through IMULAB.
          </P>
          <P>
            IMULAB may log audit events (e.g. consent changes, plan actions) to protect members and meet
            accountability requirements.
          </P>
        </Section>
      </AnimatedEntrance>

      <AnimatedEntrance delay={136}>
        <Section title={`6. AI-assisted features (e.g. ${IMULAB_PULSE_NAME})`}>
          <P>
            Certain features use automated processing or AI to draft or suggest wellness-oriented content from
            data available in the account. Outputs are assistive only, may be incomplete or incorrect, and are{" "}
            <Text style={styles.emphasis}>not medical advice</Text>. Practitioners remain responsible for their
            professional judgement; members should consult a qualified clinician for clinical decisions.
          </P>
        </Section>
      </AnimatedEntrance>

      <AnimatedEntrance delay={156}>
        <Section title="7. Sharing with others">
          <P>
            We do not sell your personal data. We share it only as needed to operate IMULAB: for example
            infrastructure providers under contract, payment or fulfilment partners where you purchase products,
            or when required by law.
          </P>
          <P>
            Sharing between a member and a partner happens only on the basis recorded in the app (consent and
            scope). Members can review or change this in data-sharing and consent tools where available.
          </P>
        </Section>
      </AnimatedEntrance>

      <AnimatedEntrance delay={176}>
        <Section title="8. Retention and security">
          <P>
            We retain data only as long as needed for the purposes above, legal obligations, and dispute
            resolution. Technical and organisational measures (encryption in transit, access controls, logging)
            are used to protect data; no system is perfectly secure.
          </P>
        </Section>
      </AnimatedEntrance>

      <AnimatedEntrance delay={196}>
        <Section title="9. International transfers">
          <P>
            If we transfer data outside the UK or EEA, we use appropriate safeguards (e.g. standard contractual
            clauses or adequacy decisions) where required by law.
          </P>
        </Section>
      </AnimatedEntrance>

      <AnimatedEntrance delay={216}>
        <Section title="10. Your rights">
          <P>
            Subject to applicable law, you may have the right to access, rectify, erase, restrict, or object to
            processing, and in some cases to data portability. You may withdraw consent where processing is
            consent-based.
          </P>
          <P>
            To exercise rights, contact <Text style={styles.emphasis}>{SUPPORT_EMAIL}</Text>. You may also
            complain to your supervisory authority (in the UK, the ICO).
          </P>
        </Section>
      </AnimatedEntrance>

      <AnimatedEntrance delay={236}>
        <Section title="11. Children">
          <P>
            IMULAB is not directed at children. If you believe we have collected a child’s data in error,
            contact us so we can delete it.
          </P>
        </Section>
      </AnimatedEntrance>

      <AnimatedEntrance delay={256}>
        <Section title="12. Changes">
          <P>
            We may update this policy as our product or the law evolves. Material changes will be reflected in the
            app and, where appropriate, notified. The version date at the top shows the latest in-app revision.
          </P>
        </Section>
      </AnimatedEntrance>

      <AnimatedEntrance delay={276}>
        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Website copy & contact</Text>
          <P>
            A version of this policy may also appear on our website. If you prefer to read it in the browser:
          </P>
          <TouchableOpacity onPress={openWebsiteMirror} activeOpacity={0.85} style={styles.linkBtn}>
            <Text style={styles.linkBtnText}>{PRIVACY_POLICY_URL}</Text>
          </TouchableOpacity>
          <P>Questions: {SUPPORT_EMAIL}</P>
        </Card>
      </AnimatedEntrance>

      {Platform.OS === "web" ? <View style={{ height: theme.spacing.xxl }} /> : null}
    </ScreenScaffold>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: theme.spacing.xxl * 2.5,
  },
  backBtn: {
    alignSelf: "flex-start",
    marginBottom: theme.spacing.md,
    paddingVertical: 6,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.chip,
  },
  backBtnText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
  },
  title: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xl,
    fontWeight: "800",
    marginTop: theme.spacing.sm,
  },
  subtitle: {
    color: theme.colors.textSecondary,
    marginTop: theme.spacing.xs,
    marginBottom: theme.spacing.sm,
    lineHeight: 22,
    fontSize: theme.fontSize.sm,
  },
  meta: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    marginBottom: theme.spacing.lg,
  },
  card: {
    marginBottom: theme.spacing.md,
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: "800",
    marginBottom: theme.spacing.sm,
  },
  body: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    lineHeight: 22,
    marginBottom: theme.spacing.sm,
  },
  emphasis: {
    color: theme.colors.text,
    fontWeight: "600",
  },
  linkBtn: {
    marginVertical: theme.spacing.sm,
    paddingVertical: theme.spacing.sm,
  },
  linkBtnText: {
    color: theme.colors.primaryLight,
    fontSize: theme.fontSize.sm,
    fontWeight: "700",
    textDecorationLine: "underline",
  },
});
