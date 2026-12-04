// Loaded first by chatbot.test.ts. The unit tests never touch the database, but some imported
// files check that MONGODB_URI exists, so give it a harmless value when .env is missing.
import "dotenv/config";
process.env.MONGODB_URI ??= "mongodb://127.0.0.1:27017/unit-tests-not-used";
