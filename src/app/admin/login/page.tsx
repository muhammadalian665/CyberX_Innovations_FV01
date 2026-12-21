import type { Metadata } from "next";
import Image from "next/image";
import { Card } from "@astryxdesign/core/Card";
import { Center } from "@astryxdesign/core/Center";
import { Heading } from "@astryxdesign/core/Heading";
import { Link } from "@astryxdesign/core/Link";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import logoWhite from "../../../../public/brand/logo-white.png";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false, follow: false },
};

export default function LoginPage() {
  return (
    <Center role="main" axis="both" padding={6} className="min-h-dvh">
      <VStack gap={6} hAlign="center" width="100%" maxWidth={400}>
        <Image src={logoWhite} alt="CyberX Innovations" height={36} priority />
        <Card padding={8} width="100%">
          <VStack gap={6}>
            <VStack gap={1}>
              <Heading level={1}>Sign in to the CRM</Heading>
              <Text color="secondary">For CyberX Innovations team members.</Text>
            </VStack>
            <LoginForm />
          </VStack>
        </Card>
        <Link href="/">Back to the website</Link>
      </VStack>
    </Center>
  );
}
