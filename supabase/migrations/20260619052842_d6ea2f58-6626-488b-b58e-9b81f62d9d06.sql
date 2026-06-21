
ALTER TABLE public.appointments ADD CONSTRAINT appointments_patient_id_fkey_profiles FOREIGN KEY (patient_id) REFERENCES public.profiles(id) ON DELETE CASCADE;
ALTER TABLE public.appointments ADD CONSTRAINT appointments_doctor_id_fkey_profiles FOREIGN KEY (doctor_id) REFERENCES public.profiles(id) ON DELETE CASCADE;
ALTER TABLE public.prescriptions ADD CONSTRAINT prescriptions_doctor_id_fkey_profiles FOREIGN KEY (doctor_id) REFERENCES public.profiles(id) ON DELETE CASCADE;
ALTER TABLE public.prescriptions ADD CONSTRAINT prescriptions_patient_id_fkey_profiles FOREIGN KEY (patient_id) REFERENCES public.profiles(id) ON DELETE CASCADE;
ALTER TABLE public.doctors ADD CONSTRAINT doctors_user_id_fkey_profiles FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;
