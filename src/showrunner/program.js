export const SHOWRUNNER_PROGRAM = `root = ShowScript(stage, seller, audience, telemetry, control, verdict)
stage = StageScene("A lamp for people who hate mornings", "It refuses to let sunrise win.", "◐", "ember", "SECONDS LEFT")
seller = SellerBrief("Overconfident infomercial host", "The lamp is afraid of the dark.", "Never claim it cures sleep.", "Call it mood furniture and keep moving.")
twistA = TwistOption("crime", "The lamp is evidence", "Treat every feature like it might be read back in court.", @VoteTwist("crime"))
twistB = TwistOption("ex", "The lamp belonged to your ex", "Win them back through lighting choices.", @VoteTwist("ex"))
audience = AudienceScene(twistA, twistB, "I'D RISK IT", "You bought the darkness. Look up.", @BuyIn())
telemetry = PerformanceTelemetry("VOICE", "LAMP CHARGE", "DEAD AIR", "Bright idea: accuse the sunrise of selling out.")
control = ControlRoom("Start 30-second pitch", @StartPitch(), "Next seller", @NextSeller())
verdict = VerdictCard("Sold out of darkness", "The lamp remains at large", "Next seller: inherit the lamp.")`;
