import streamlit as st
import pandas as pd
import plotly.express as px

st.set_page_config(page_title="Supplier Risk Analyzer", layout="wide")

st.title("Supplier Risk Analyzer")
st.markdown("Upload an Excel file with supplier data to calculate and visualize risk scores.")

uploaded_file = st.file_uploader("Choose an Excel file", type=["xlsx", "xls"])

if uploaded_file is not None:
    try:
        df = pd.read_excel(uploaded_file)

        required_cols = ["Supplier Name", "On Time Delivery %", "Defect Rate %", "Lead Time Days"]
        missing = [c for c in required_cols if c not in df.columns]
        if missing:
            st.error(f"Missing required columns: {', '.join(missing)}")
        else:
            df["Risk Score"] = (
                (100 - df["On Time Delivery %"])
                + (df["Defect Rate %"] * 2)
                + (df["Lead Time Days"] / 2)
            )
            df = df.sort_values("Risk Score", ascending=False).reset_index(drop=True)
            df["Risk Score"] = df["Risk Score"].round(2)

            st.subheader("Risk Rankings")
            st.caption("Red: >60 | Amber: 30–60 | Green: <30")

            def color_row(row):
                score = row["Risk Score"]
                if score > 60:
                    return ["background-color: #ffcccc"] * len(row)
                elif score >= 30:
                    return ["background-color: #fff3cd"] * len(row)
                else:
                    return ["background-color: #d4edda"] * len(row)

            styled = df.style.apply(color_row, axis=1)
            st.dataframe(styled, use_container_width=True, hide_index=True)

            st.subheader("Risk Score Chart")
            fig = px.bar(
                df,
                x="Supplier Name",
                y="Risk Score",
                color="Risk Score",
                color_continuous_scale=["#28a745", "#ffc107", "#dc3545"],
                color_continuous_midpoint=45,
            )
            fig.update_layout(
                xaxis_title="Supplier",
                yaxis_title="Risk Score",
                showlegend=False,
                height=400,
            )
            st.plotly_chart(fig, use_container_width=True)

    except Exception as e:
        st.error(f"Error reading file: {e}")
else:
    st.info("Upload an Excel file to get started. Use sample_data.xlsx to try it out.")
