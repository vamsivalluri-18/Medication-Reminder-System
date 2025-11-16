const functions = require("firebase-functions");
const admin = require("firebase-admin");
admin.initializeApp();

const twilio = require("twilio");

const twilioSid = "YOUR_TWILIO_ACCOUNT_SID";
const twilioAuthToken = "YOUR_TWILIO_AUTH_TOKEN";
const twilioPhoneNumber = "YOUR_TWILIO_PHONE_NUMBER";

const client = new twilio(twilioSid, twilioAuthToken);

exports.onDoseMissed = functions.database
  .ref("/pillBox/device1/status")
  .onUpdate(async (change, context) => {
    const status = change.after.val();
    const previousStatus = change.before.val();

    if (status === "MISSED" && previousStatus !== "MISSED") {
      console.log("Dose missed. Notifying caregiver.");

      const db = admin.database();
      const infoRef = db.ref("/pillBox/device1/medicineInfo");
      const caregiverRef = db.ref("/caregiver/phone");

      const infoSnapshot = await infoRef.once("value");
      const caregiverSnapshot = await caregiverRef.once("value");

      const medicineInfo = infoSnapshot.val();
      const caregiverPhone = caregiverSnapshot.val();

      if (!caregiverPhone) {
        console.error("Caregiver phone number not found.");
        return null;
      }

      console.log(`Calling ${caregiverPhone}...`);

      const twimlMessage = `
        <Response>
          <Say>
            This is an automated alert from the Smart Pill Box. 
            A medication dose was missed. 
            The missed dose was: ${medicineInfo}. 
            Please check on the patient. 
            Repeating. ${medicineInfo}.
          </Say>
        </Response>
      `;

      try {
        await client.calls.create({
          twiml: twimlMessage,
          to: caregiverPhone,
          from: twilioPhoneNumber,
        });
        console.log("Call placed successfully.");
      } catch (error) {
        console.error("Error placing call:", error);
      }
      return null;
    }
    return null;
  });