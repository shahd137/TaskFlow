const sendEmail = async ({ to, subject, text, html }) => {
  try {
    if (!to || !subject || (!text && !html)) {
      throw new Error("Recipient, subject, and email content are required");
    }
    const email = {
      id: `mock-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      to,
      subject,
      text: text || "",
      html: html || "",
      status: "SIMULATED",
      createdAt: new Date().toISOString(),
    };
    console.log("\n------------- TASKFLOW MOCK EMAIL ----------");
    console.log("To:", email.to);
    console.log("Subject:", email.subject);
    console.log("Message:", email.text || email.html);
    console.log("Status:", email.status);
    console.log("----------------------------------------------\n");
    return {
      success: true,
      message: "Mock email generated successfully",
      email,
    };
  } catch (error) {
    console.error("Mock email error:", error.message);

    return {
      success: false,
      message: error.message,
    };
  }
};

module.exports = { sendEmail };