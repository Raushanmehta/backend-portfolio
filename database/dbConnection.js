import mongoose from "mongoose";
import dns from "dns";

dns.setServers([
  '1.1.1.1',  
  '8.8.8.8'
])


const dbConnection = () => {
  mongoose
    .connect(process.env.MONGO_URL, {
      dbName: "PORTFOLIO",
    })
    .then(() => {
      console.log("Connected to database");
    })
    .catch((error) => {
      console.log(`Some Error Occured while Connecting to Database: ${error}`);
    });
};
export default dbConnection;
