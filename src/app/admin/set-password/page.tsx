import type { Metadata } from "next";
import Image from "next/image";
import { Card } from "@astryxdesign/core/Card";
import { Center } from "@astryxdesign/core/Center";
import { Heading } from "@astryxdesign/core/Heading";
import { VStack } from "@astryxdesign/core/VStack";
import logoWhite from "../../../../public/brand/logo-white.png";
import { SetPasswordForm } from "./set-password-form";

export const metadata: Metadata = {
  title: "Set your password",
  robots: { index: false, follow: false },
  // The page is opened from a one-time link: never pass its address on to another site.
  referrer: "no-referrer",
};

export default function SetPasswordPage() {
  return (
    <Center role="main" axis="both" padding={6} className="min-h-dvh">
      <VStack gap={6} hAlign="center" width="100%" maxWidth={420}>
        <Image src={logoWhite} alt="CyberX Innovations" height={36} priority />
        <Card padding={8} width="100%">
          <VStack gap={5}>
            <Heading level={1}>Set your password</Heading>
            <SetPasswordForm />
          </VStack>
        </Card>
      </VStack>
    </Center>
  );
}
