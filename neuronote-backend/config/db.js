const mongoose = require("mongoose");

const connectDB = async () => {
  try {
    const uri = process.env.MONGO_URI;
    const isLocal =
      uri.startsWith("mongodb://localhost") ||
      uri.startsWith("mongodb://127.0.0.1");

    // Enforce TLS for remote database connections
    const options = {
      serverSelectionTimeoutMS: 5000,
      maxPoolSize: 10,
      ...(isLocal ? {} : { tls: true }),
    };

    if (!isLocal && !uri.includes("@")) {
      console.warn("SECURITY WARNING: Remote MONGO_URI should include authentication credentials and IP allowlisting.");
    }

    const conn = await mongoose.connect(uri, options);
    console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`❌ MongoDB Connection Error: ${error.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;
