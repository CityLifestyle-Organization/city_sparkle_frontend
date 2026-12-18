import { configureStore } from "@reduxjs/toolkit";
import authReducer from "./auth/authSlice";
import userReducer from "./user/userSlice";
import adminReducer from "./admin/adminSlice";
import companyCategoryReducer from "./companyCategory/companyCategorySlice";

export const store = configureStore({
  reducer: {
    auth: authReducer,
    user: userReducer,
    admin: adminReducer,
    companyCategory: companyCategoryReducer,
  },
});
